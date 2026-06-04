// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

abstract contract ReentrancyGuard {
    uint256 private _status = 1;
    modifier nonReentrant() { require(_status != 2, "Reentrant"); _status = 2; _; _status = 1; }
}

contract Invoice is ReentrancyGuard {
    struct InvoiceData {
        address creator;
        address payer;
        uint256 amount;
        string  description;
        string  emoji;
        bool    paid;
        uint256 createdAt;
        uint256 paidAt;
    }

    InvoiceData[] public invoices;
    mapping(address => uint256[]) public created;
    mapping(address => uint256[]) public paid;
    uint256 public totalInvoices;
    uint256 public totalPaid;

    event InvoiceCreated(address indexed creator, uint256 indexed id, uint256 amount, string description);
    event InvoicePaid(address indexed payer, uint256 indexed id, uint256 amount);

    function create(uint256 amount, string calldata description, string calldata emoji) external returns (uint256) {
        require(amount > 0, "Amount must be > 0");
        require(bytes(description).length > 0 && bytes(description).length <= 200, "Description 1-200");
        uint256 id = invoices.length;
        invoices.push(InvoiceData(msg.sender, address(0), amount, description, emoji, false, block.timestamp, 0));
        created[msg.sender].push(id);
        totalInvoices++;
        emit InvoiceCreated(msg.sender, id, amount, description);
        return id;
    }

    function pay(uint256 invoiceId) external payable nonReentrant {
        require(invoiceId < invoices.length, "Invalid invoice");
        InvoiceData storage inv = invoices[invoiceId];
        require(!inv.paid, "Already paid");
        require(msg.sender != inv.creator, "Cannot pay own invoice");
        require(msg.value == inv.amount, "Wrong amount");
        inv.paid   = true;
        inv.payer  = msg.sender;
        inv.paidAt = block.timestamp;
        paid[msg.sender].push(invoiceId);
        totalPaid++;
        (bool ok, ) = payable(inv.creator).call{value: msg.value}("");
        require(ok, "Transfer failed");
        emit InvoicePaid(msg.sender, invoiceId, msg.value);
    }

    function getCreated(address user) external view returns (InvoiceData[] memory) {
        uint256[] memory ids = created[user];
        InvoiceData[] memory result = new InvoiceData[](ids.length);
        for (uint256 i = 0; i < ids.length; i++) result[i] = invoices[ids[i]];
        return result;
    }

    function getRecent(uint256 count) external view returns (InvoiceData[] memory) {
        require(count <= 20, "Max 20");
        uint256 total = invoices.length;
        uint256 n = count > total ? total : count;
        InvoiceData[] memory result = new InvoiceData[](n);
        for (uint256 i = 0; i < n; i++) result[i] = invoices[total - 1 - i];
        return result;
    }

    function getInvoice(uint256 id) external view returns (InvoiceData memory) {
        require(id < invoices.length, "Invalid");
        return invoices[id];
    }
}
