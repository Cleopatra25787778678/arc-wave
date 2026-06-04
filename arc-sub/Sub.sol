// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

abstract contract ReentrancyGuard {
    uint256 private _status = 1;
    modifier nonReentrant() { require(_status != 2, "Reentrant"); _status = 2; _; _status = 1; }
}

contract Sub is ReentrancyGuard {
    struct Channel {
        address owner;
        string  name;
        string  description;
        string  emoji;
        uint256 monthlyFee;
        uint256 subscribers;
        uint256 totalPosts;
        uint256 createdAt;
    }
    struct Post {
        uint256 channelId;
        address author;
        string  content;
        string  emoji;
        uint256 timestamp;
    }

    Channel[] public channels;
    Post[]    public posts;
    mapping(address => mapping(uint256 => uint256)) public subExpiry; // user => channelId => timestamp
    mapping(address => uint256[]) public myChannels;
    mapping(uint256 => uint256[]) public channelPosts;
    uint256 public totalChannels;

    event ChannelCreated(address indexed owner, uint256 indexed id, string name);
    event Subscribed(address indexed user, uint256 indexed channelId, uint256 expiry);
    event Published(address indexed author, uint256 indexed channelId, uint256 postId);

    function createChannel(
        string calldata name,
        string calldata description,
        string calldata emoji,
        uint256 monthlyFee
    ) external {
        require(bytes(name).length > 0 && bytes(name).length <= 50, "Name 1-50");
        uint256 id = channels.length;
        channels.push(Channel(msg.sender, name, description, emoji, monthlyFee, 0, 0, block.timestamp));
        myChannels[msg.sender].push(id);
        totalChannels++;
        emit ChannelCreated(msg.sender, id, name);
    }

    function subscribe(uint256 channelId) external payable nonReentrant {
        require(channelId < channels.length, "Invalid channel");
        Channel storage ch = channels[channelId];
        require(msg.value == ch.monthlyFee, "Wrong fee");
        uint256 current = subExpiry[msg.sender][channelId];
        uint256 base = current > block.timestamp ? current : block.timestamp;
        subExpiry[msg.sender][channelId] = base + 30 days;
        if (current == 0 || current <= block.timestamp) ch.subscribers++;
        if (ch.monthlyFee > 0) {
            (bool ok, ) = payable(ch.owner).call{value: msg.value}("");
            require(ok, "Payment failed");
        }
        emit Subscribed(msg.sender, channelId, subExpiry[msg.sender][channelId]);
    }

    function publish(uint256 channelId, string calldata content, string calldata emoji) external {
        require(channelId < channels.length, "Invalid channel");
        require(channels[channelId].owner == msg.sender, "Not owner");
        require(bytes(content).length > 0 && bytes(content).length <= 1000, "Content 1-1000");
        uint256 postId = posts.length;
        posts.push(Post(channelId, msg.sender, content, emoji, block.timestamp));
        channelPosts[channelId].push(postId);
        channels[channelId].totalPosts++;
        emit Published(msg.sender, channelId, postId);
    }

    function isSubscribed(address user, uint256 channelId) external view returns (bool) {
        return subExpiry[user][channelId] > block.timestamp;
    }

    function getChannelPosts(uint256 channelId, uint256 count) external view returns (Post[] memory) {
        require(count <= 20, "Max 20");
        uint256[] storage ids = channelPosts[channelId];
        uint256 total = ids.length;
        uint256 n = count > total ? total : count;
        Post[] memory result = new Post[](n);
        for (uint256 i = 0; i < n; i++) result[i] = posts[ids[total - 1 - i]];
        return result;
    }

    function getChannels(uint256 offset, uint256 limit) external view returns (Channel[] memory result, uint256 total) {
        require(limit <= 20, "Max 20");
        total = channels.length;
        uint256 start = offset < total ? offset : total;
        uint256 end   = start + limit > total ? total : start + limit;
        uint256 n     = end > start ? end - start : 0;
        result = new Channel[](n);
        for (uint256 i = 0; i < n; i++) result[i] = channels[total - 1 - start - i];
    }

    function getMyChannels(address user) external view returns (Channel[] memory) {
        uint256[] memory ids = myChannels[user];
        Channel[] memory result = new Channel[](ids.length);
        for (uint256 i = 0; i < ids.length; i++) result[i] = channels[ids[i]];
        return result;
    }
}
