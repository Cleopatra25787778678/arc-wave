// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

abstract contract ReentrancyGuard {
    uint256 private _status = 1;
    modifier nonReentrant() { require(_status != 2, "Reentrant"); _status = 2; _; _status = 1; }
}

contract Market is ReentrancyGuard {
    enum Status { Open, Sold, Cancelled }

    struct Listing {
        address seller;
        address buyer;
        string  name;
        string  description;
        string  emoji;
        string  category;
        uint256 price;
        Status  status;
        uint256 createdAt;
        uint256 soldAt;
    }

    Listing[] public listings;
    mapping(address => uint256[]) public sellerListings;
    mapping(address => uint256[]) public buyerPurchases;
    uint256 public totalListings;
    uint256 public totalSold;

    event Listed(address indexed seller, uint256 indexed id, string name, uint256 price);
    event Sold(address indexed buyer, uint256 indexed id, uint256 price);
    event Cancelled(address indexed seller, uint256 indexed id);

    function list(
        string calldata name,
        string calldata description,
        string calldata emoji,
        string calldata category,
        uint256 price
    ) external {
        require(bytes(name).length > 0 && bytes(name).length <= 80, "Name 1-80");
        require(price > 0, "Price must be > 0");
        uint256 id = listings.length;
        listings.push(Listing(msg.sender, address(0), name, description, emoji, category, price, Status.Open, block.timestamp, 0));
        sellerListings[msg.sender].push(id);
        totalListings++;
        emit Listed(msg.sender, id, name, price);
    }

    function buy(uint256 listingId) external payable nonReentrant {
        require(listingId < listings.length, "Invalid listing");
        Listing storage l = listings[listingId];
        require(l.status == Status.Open, "Not available");
        require(msg.sender != l.seller, "Cannot buy own listing");
        require(msg.value == l.price, "Wrong price");
        l.status = Status.Sold;
        l.buyer  = msg.sender;
        l.soldAt = block.timestamp;
        buyerPurchases[msg.sender].push(listingId);
        totalSold++;
        (bool ok, ) = payable(l.seller).call{value: msg.value}("");
        require(ok, "Payment failed");
        emit Sold(msg.sender, listingId, msg.value);
    }

    function cancel(uint256 listingId) external {
        require(listingId < listings.length, "Invalid listing");
        Listing storage l = listings[listingId];
        require(l.seller == msg.sender, "Not your listing");
        require(l.status == Status.Open, "Cannot cancel");
        l.status = Status.Cancelled;
        emit Cancelled(msg.sender, listingId);
    }

    function getOpen(uint256 offset, uint256 limit) external view returns (Listing[] memory result, uint256 total) {
        require(limit <= 20, "Max 20");
        uint256 count = 0;
        for (uint256 i = 0; i < listings.length; i++) {
            if (listings[i].status == Status.Open) count++;
        }
        total = count;
        uint256 n = limit > count ? count : limit;
        result = new Listing[](n);
        uint256 j = 0; uint256 skipped = 0;
        for (uint256 i = listings.length; i > 0 && j < n; i--) {
            if (listings[i-1].status == Status.Open) {
                if (skipped < offset) { skipped++; continue; }
                result[j++] = listings[i-1];
            }
        }
    }

    function getMyListings(address user) external view returns (Listing[] memory) {
        uint256[] memory ids = sellerListings[user];
        Listing[] memory result = new Listing[](ids.length);
        for (uint256 i = 0; i < ids.length; i++) result[i] = listings[ids[i]];
        return result;
    }

    function getMyPurchases(address user) external view returns (Listing[] memory) {
        uint256[] memory ids = buyerPurchases[user];
        Listing[] memory result = new Listing[](ids.length);
        for (uint256 i = 0; i < ids.length; i++) result[i] = listings[ids[i]];
        return result;
    }
}
