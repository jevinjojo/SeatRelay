// SPDX-License-Identifier: MIT
pragma solidity 0.8.29;

interface IOmni {
    struct Callback { uint256 chainId; address recipient; uint64 gasLimit; bytes payload; }
    function subscribe(uint256,address,uint256,uint256,uint256,uint256) external;
    function requestCallbackV_1_0(Callback calldata config) external;
}

contract Relay {
    struct LogRecord {
        uint256 chainId; address contractAddress; uint256 topic0; uint256 topic1;
        uint256 topic2; uint256 topic3; bytes data; uint256 blockNumber;
        uint256 opCode; uint256 blockHash; uint256 txHash; uint256 logIndex;
    }
    IOmni public constant SYSTEM = IOmni(0x8888888888888888888888888888888888888888);
    uint256 constant ANY = 0xa65f96fc951c35ead38878e0f0b7a3c744a6f5ccc1476b313353ce31712313ad;
    uint256 constant CANCELLED = uint256(keccak256("Cancelled(uint256)"));
    address public immutable ticket;
    address public immutable queue;
    event Forwarded(uint256 indexed id, uint256 indexed originTx);

    constructor(address source, address destination) {
        ticket = source;
        queue = destination;
        SYSTEM.subscribe(84532, source, CANCELLED, ANY, ANY, ANY);
    }

    function react(LogRecord calldata record) external {
        require(msg.sender == address(SYSTEM), "Only Omni");
        if (record.chainId != 84532 || record.contractAddress != ticket || record.topic0 != CANCELLED) return;
        // The destination proxy reserves part of this budget before calling Queue.
        SYSTEM.requestCallbackV_1_0(IOmni.Callback(11155111, queue, 1000000,
            abi.encodeWithSignature("release(address,uint256)", address(0), record.topic1)));
        emit Forwarded(record.topic1, record.txHash);
    }
}
