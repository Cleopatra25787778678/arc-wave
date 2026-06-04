// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

abstract contract ReentrancyGuard {
    uint256 private _status = 1;
    modifier nonReentrant() { require(_status != 2, "Reentrant"); _status = 2; _; _status = 1; }
}

contract Social is ReentrancyGuard {
    struct Profile {
        string  username;
        string  bio;
        string  avatar;
        uint256 joinedAt;
        bool    exists;
    }
    struct Post {
        address author;
        string  content;
        string  emoji;
        uint256 timestamp;
        uint256 likes;
        uint256 tipsTotal;
    }

    mapping(address => Profile)  public profiles;
    Post[]                        public posts;
    mapping(address => uint256[]) public userPosts;
    mapping(address => mapping(address => bool)) public following;
    mapping(address => uint256)  public followerCount;
    mapping(address => uint256)  public followingCount;
    mapping(address => mapping(uint256 => bool)) public liked;
    address[]                    public allUsers;
    uint256                      public totalPosts;

    event ProfileCreated(address indexed user, string username);
    event Posted(address indexed author, uint256 indexed postId, string content);
    event Liked(address indexed liker, uint256 indexed postId);
    event Followed(address indexed from, address indexed to);
    event Tipped(address indexed from, uint256 indexed postId, uint256 amount);

    function createProfile(string calldata username, string calldata bio, string calldata avatar) external {
        require(bytes(username).length > 0 && bytes(username).length <= 30, "Username 1-30");
        require(!profiles[msg.sender].exists, "Profile exists");
        profiles[msg.sender] = Profile(username, bio, avatar, block.timestamp, true);
        allUsers.push(msg.sender);
        emit ProfileCreated(msg.sender, username);
    }

    function updateProfile(string calldata bio, string calldata avatar) external {
        require(profiles[msg.sender].exists, "No profile");
        profiles[msg.sender].bio    = bio;
        profiles[msg.sender].avatar = avatar;
    }

    function post(string calldata content, string calldata emoji) external {
        require(profiles[msg.sender].exists, "Create profile first");
        require(bytes(content).length > 0 && bytes(content).length <= 280, "Content 1-280");
        uint256 id = posts.length;
        posts.push(Post(msg.sender, content, emoji, block.timestamp, 0, 0));
        userPosts[msg.sender].push(id);
        totalPosts++;
        emit Posted(msg.sender, id, content);
    }

    function like(uint256 postId) external {
        require(postId < posts.length, "Invalid post");
        require(!liked[msg.sender][postId], "Already liked");
        liked[msg.sender][postId] = true;
        posts[postId].likes++;
        emit Liked(msg.sender, postId);
    }

    function follow(address user) external {
        require(user != msg.sender, "Cannot follow self");
        require(!following[msg.sender][user], "Already following");
        following[msg.sender][user] = true;
        followerCount[user]++;
        followingCount[msg.sender]++;
        emit Followed(msg.sender, user);
    }

    function unfollow(address user) external {
        require(following[msg.sender][user], "Not following");
        following[msg.sender][user] = false;
        followerCount[user]--;
        followingCount[msg.sender]--;
    }

    function tip(uint256 postId) external payable nonReentrant {
        require(postId < posts.length, "Invalid post");
        require(msg.value > 0, "Amount must be > 0");
        address author = posts[postId].author;
        require(author != msg.sender, "Cannot tip own post");
        posts[postId].tipsTotal += msg.value;
        (bool ok, ) = payable(author).call{value: msg.value}("");
        require(ok, "Tip failed");
        emit Tipped(msg.sender, postId, msg.value);
    }

    function getRecent(uint256 count) external view returns (Post[] memory) {
        require(count <= 20, "Max 20");
        uint256 total = posts.length;
        uint256 n = count > total ? total : count;
        Post[] memory result = new Post[](n);
        for (uint256 i = 0; i < n; i++) result[i] = posts[total - 1 - i];
        return result;
    }

    function getUserPosts(address user) external view returns (Post[] memory) {
        uint256[] memory ids = userPosts[user];
        Post[] memory result = new Post[](ids.length);
        for (uint256 i = 0; i < ids.length; i++) result[i] = posts[ids[i]];
        return result;
    }

    function getUsers(uint256 count) external view returns (address[] memory) {
        require(count <= 50, "Max 50");
        uint256 total = allUsers.length;
        uint256 n = count > total ? total : count;
        address[] memory result = new address[](n);
        for (uint256 i = 0; i < n; i++) result[i] = allUsers[total - 1 - i];
        return result;
    }
}
