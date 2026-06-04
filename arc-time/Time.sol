// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

abstract contract ReentrancyGuard {
    uint256 private _status = 1;
    modifier nonReentrant() { require(_status != 2, "Reentrant"); _status = 2; _; _status = 1; }
}

contract Time is ReentrancyGuard {
    struct Lock {
        address sender;
        address recipient;
        uint256 amount;
        uint256 unlockTime;
        string  message;
        string  emoji;
        bool    claimed;
        uint256 createdAt;
    }

    Lock[]    public locks;
    mapping(address => uint256[]) public sent;
    mapping(address => uint256[]) public received;
    uint256 public totalLocks;
    uint256 public totalClaimed;

    event Locked(address indexed sender, address indexed recipient, uint256 indexed lockId, uint256 unlockTime, uint256 amount);
    event Claimed(address indexed recipient, uint256 indexed lockId, uint256 amount);

    function lock(
        address recipient,
        uint256 unlockTime,
        string calldata message,
        string calldata emoji
    ) external payable {
        require(msg.value > 0, "Amount must be > 0");
        require(unlockTime > block.timestamp, "Must unlock in the future");
        require(unlockTime <= block.timestamp + 365 days * 10, "Max 10 years");
        require(recipient != address(0), "Invalid recipient");
        require(bytes(message).length <= 200, "Message max 200");
        uint256 id = locks.length;
        locks.push(Lock(msg.sender, recipient, msg.value, unlockTime, message, emoji, false, block.timestamp));
        sent[msg.sender].push(id);
        received[recipient].push(id);
        totalLocks++;
        emit Locked(msg.sender, recipient, id, unlockTime, msg.value);
    }

    function claim(uint256 lockId) external nonReentrant {
        require(lockId < locks.length, "Invalid lock");
        Lock storage l = locks[lockId];
        require(l.recipient == msg.sender, "Not your lock");
        require(!l.claimed, "Already claimed");
        require(block.timestamp >= l.unlockTime, "Not unlocked yet");
        l.claimed = true;
        totalClaimed++;
        (bool ok, ) = payable(msg.sender).call{value: l.amount}("");
        require(ok, "Claim failed");
        emit Claimed(msg.sender, lockId, l.amount);
    }

    function getSent(address user) external view returns (Lock[] memory) {
        uint256[] memory ids = sent[user];
        Lock[] memory result = new Lock[](ids.length);
        for (uint256 i = 0; i < ids.length; i++) result[i] = locks[ids[i]];
        return result;
    }

    function getReceived(address user) external view returns (Lock[] memory) {
        uint256[] memory ids = received[user];
        Lock[] memory result = new Lock[](ids.length);
        for (uint256 i = 0; i < ids.length; i++) result[i] = locks[ids[i]];
        return result;
    }

    function getRecent(uint256 count) external view returns (Lock[] memory) {
        require(count <= 20, "Max 20");
        uint256 total = locks.length;
        uint256 n = count > total ? total : count;
        Lock[] memory result = new Lock[](n);
        for (uint256 i = 0; i < n; i++) result[i] = locks[total - 1 - i];
        return result;
    }

    function timeUntilUnlock(uint256 lockId) external view returns (uint256) {
        require(lockId < locks.length, "Invalid");
        uint256 unlock = locks[lockId].unlockTime;
        if (block.timestamp >= unlock) return 0;
        return unlock - block.timestamp;
    }
}
