// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

contract SeedSecure {
    enum BatchStatus { Manufactured, InTransit, AtRetailer }

    struct Batch {
        uint256 batchID;
        string seedType;
        uint256 purityScore;
        BatchStatus status;
        // Removed 'isSold' so the batch doesn't lock after 1 packet
    }

    struct Location {
        string latitude;
        string longitude;
    }

    address public manufacturer;
    mapping(uint256 => Batch) private _batches;
    
    function batches(uint256 _batchID) public view returns (uint256, string memory, uint256, address, bool, BatchStatus) {
        Batch memory b = _batches[_batchID];
        bool exists = b.batchID != 0;
        return (b.batchID, b.seedType, b.purityScore, manufacturer, exists, b.status);
    }
    
    // Track burned child packets independently
    mapping(bytes32 => bool) public burnedChildPackets; 
    
    // Store irreversible coordinates for each child packet
    mapping(bytes32 => Location) public packetLocations;

    event BatchCreated(uint256 indexed batchID, string seedType, uint256 purityScore);
    event BatchStatusUpdated(uint256 indexed batchID, BatchStatus status);
    event SeedSold(uint256 indexed batchID, bytes32 childHash, address indexed buyer);
    event LocationLocked(bytes32 indexed childHash, string latitude, string longitude);

    modifier onlyManufacturer() {
        require(msg.sender == manufacturer, "Only manufacturer can perform this action");
        _;
    }

    constructor() {
        manufacturer = msg.sender;
    }

    function createBatch(uint256 _batchID, string memory _seedType, uint256 _purityScore) external onlyManufacturer {
        require(_batches[_batchID].batchID == 0, "Batch ID already exists");
        
        _batches[_batchID] = Batch({
            batchID: _batchID,
            seedType: _seedType,
            purityScore: _purityScore,
            status: BatchStatus.Manufactured
        });

        emit BatchCreated(_batchID, _seedType, _purityScore);
    }

    function transferManufacturer(address _newManufacturer) external onlyManufacturer {
        manufacturer = _newManufacturer;
    }

    function updateBatchStatus(uint256 _batchID, BatchStatus _newStatus) external onlyManufacturer {
        require(_batches[_batchID].batchID != 0, "Batch does not exist");
        _batches[_batchID].status = _newStatus;
        emit BatchStatusUpdated(_batchID, _newStatus);
    }

    function verifyAndSell(uint256 _batchID, bytes32 _childHash, string memory _lat, string memory _lng) external {
        require(_batches[_batchID].batchID != 0, "Batch does not exist");
        
        // Supply Chain State Rule: Child packets cannot be verified unless they have reached the retailer
        require(
            _batches[_batchID].status == BatchStatus.AtRetailer, 
            "Security Alert: Parent batch has not reached the retailer yet."
        );
        
        // This enforces the rule: "Individual Child Packet One-Time Validation"
        require(!burnedChildPackets[_childHash], "WARNING: FAKE OR DUPLICATE DETECTED. This packet has already been verified.");
        
        // Enforce rigid one-time location lock
        require(bytes(packetLocations[_childHash].latitude).length == 0, "Location already locked");

        // Burn the specific child packet hash
        burnedChildPackets[_childHash] = true;
        
        // Permanently set coordinates
        packetLocations[_childHash] = Location({
            latitude: _lat,
            longitude: _lng
        });

        emit SeedSold(_batchID, _childHash, msg.sender);
        emit LocationLocked(_childHash, _lat, _lng);
    }
}
