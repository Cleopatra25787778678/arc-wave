// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract Drop {
    struct DropRecord {
        address sender;
        uint256 total;
        uint256 recipients;
        uint256 timestamp;
        string  note;
    }

    DropRecord[] public drops;
    mapping(address => uint256) public totalSent;
    mapping(address => uint256) public dropCount;
    uint256 public totalDrops;
    uint256 public totalUSDCSent;

    event Dropped(address indexed sender, uint256 total, uint256 recipients, string note);

    // Send different amounts to different addresses
    function drop(
        address[] calldata recipients,
        uint256[] calldata amounts,
        string calldata note
    ) external payable {
        require(recipients.length == amounts.length, "Length mismatch");
        require(recipients.length >= 1 && recipients.length <= 200, "1-200 recipients");
        uint256 sum = 0;
        for (uint256 i = 0; i < amounts.length; i++) {
            require(recipients[i] != address(0), "Invalid address");
            sum += amounts[i];
        }
        require(msg.value >= sum, "Insufficient funds");
        for (uint256 i = 0; i < recipients.length; i++) {
            if (amounts[i] > 0) {
                (bool ok, ) = payable(recipients[i]).call{value: amounts[i]}("");
                require(ok, "Transfer failed");
            }
        }
        // Refund excess
        uint256 excess = msg.value - sum;
        if (excess > 0) {
            (bool ok, ) = payable(msg.sender).call{value: excess}("");
            require(ok, "Refund failed");
        }
        drops.push(DropRecord(msg.sender, sum, recipients.length, block.timestamp, note));
        totalSent[msg.sender]  += sum;
        dropCount[msg.sender]++;
        totalDrops++;
        totalUSDCSent += sum;
        emit Dropped(msg.sender, sum, recipients.length, note);
    }

    // Send equal amounts to all addresses
    function dropEqual(
        address[] calldata recipients,
        string calldata note
    ) external payable {
        require(recipients.length >= 1 && recipients.length <= 200, "1-200 recipients");
        require(msg.value > 0, "Amount must be > 0");
        uint256 amount = msg.value / recipients.length;
        require(amount > 0, "Amount too small");
        uint256 sent = 0;
        for (uint256 i = 0; i < recipients.length; i++) {
            require(recipients[i] != address(0), "Invalid address");
            (bool ok, ) = payable(recipients[i]).call{value: amount}("");
            require(ok, "Transfer failed");
            sent += amount;
        }
        // Refund remainder (rounding)
        uint256 remainder = msg.value - sent;
        if (remainder > 0) {
            (bool ok, ) = payable(msg.sender).call{value: remainder}("");
            require(ok, "Refund failed");
        }
        drops.push(DropRecord(msg.sender, sent, recipients.length, block.timestamp, note));
        totalSent[msg.sender]  += sent;
        dropCount[msg.sender]++;
        totalDrops++;
        totalUSDCSent += sent;
        emit Dropped(msg.sender, sent, recipients.length, note);
    }

    function getRecent(uint256 count) external view returns (DropRecord[] memory) {
        require(count <= 20, "Max 20");
        uint256 total = drops.length;
        uint256 n = count > total ? total : count;
        DropRecord[] memory result = new DropRecord[](n);
        for (uint256 i = 0; i < n; i++) result[i] = drops[total - 1 - i];
        return result;
    }

    function getStats(address user) external view returns (uint256 sent, uint256 count) {
        return (totalSent[user], dropCount[user]);
    }
}
