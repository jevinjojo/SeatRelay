// SPDX-License-Identifier: MIT
pragma solidity 0.8.29;

/// One deployment represents one workshop. Ticket numbers are never reused.
contract Ticket {
    address public immutable organizer = msg.sender;
    uint256 public nextId = 1;
    mapping(uint256 => address) public holder;
    event Issued(uint256 indexed id, address indexed attendee);
    event Cancelled(uint256 indexed id);

    function issue(address attendee) external returns (uint256 id) {
        require(msg.sender == organizer && attendee != address(0), "Invalid issue");
        id = nextId++;
        holder[id] = attendee;
        emit Issued(id, attendee);
    }

    function cancel(uint256 id) external {
        require(holder[id] == msg.sender, "Only ticket holder");
        delete holder[id];
        emit Cancelled(id);
    }
}
