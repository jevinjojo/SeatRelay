// SPDX-License-Identifier: MIT
pragma solidity 0.8.29;

/// FIFO with constant-time withdrawal. A released ticket remains available if nobody is waiting.
contract Queue {
    address public immutable proxy;
    address public immutable organizer = msg.sender;
    address public relay;
    address public first;
    address private last;
    uint256 public waiting;
    mapping(address => address) private next;
    mapping(address => address) private previous;
    mapping(address => bool) public queued;
    mapping(address => bool) public hasAdmission;
    mapping(uint256 => address) public admitted;
    mapping(uint256 => bool) public released;
    uint256[] private openSeats;
    uint256 private claimed;
    event Joined(address indexed attendee);
    event Left(address indexed attendee);
    event Released(uint256 indexed id);
    event Promoted(uint256 indexed id, address indexed attendee);

    constructor(address callbackProxy) {
        require(callbackProxy != address(0));
        proxy = callbackProxy;
    }

    function bind(address sender) external {
        require(msg.sender == organizer && relay == address(0) && sender != address(0));
        relay = sender;
    }

    function available() public view returns (uint256) {
        return openSeats.length - claimed;
    }

    function join() external {
        require(!queued[msg.sender] && !hasAdmission[msg.sender], "Already registered");
        emit Joined(msg.sender);
        if (available() > 0) {
            promote(openSeats[claimed++], msg.sender);
            return;
        }
        queued[msg.sender] = true;
        if (last == address(0)) first = msg.sender;
        else next[last] = msg.sender;
        previous[msg.sender] = last;
        last = msg.sender;
        waiting++;
    }

    function unlink(address who) private {
        address before = previous[who];
        address after_ = next[who];
        if (before == address(0)) first = after_;
        else next[before] = after_;
        if (after_ == address(0)) last = before;
        else previous[after_] = before;
        delete previous[who];
        delete next[who];
        delete queued[who];
        waiting--;
    }

    function leave() external {
        require(queued[msg.sender], "Not waiting");
        unlink(msg.sender);
        emit Left(msg.sender);
    }

    function release(address sender, uint256 id) external {
        require(msg.sender == proxy && relay != address(0) && sender == relay, "Unknown callback");
        if (released[id]) return;
        released[id] = true;
        emit Released(id);
        address who = first;
        if (who == address(0)) openSeats.push(id);
        else {
            unlink(who);
            promote(id, who);
        }
    }

    function promote(uint256 id, address who) private {
        admitted[id] = who;
        hasAdmission[who] = true;
        emit Promoted(id, who);
    }
}
