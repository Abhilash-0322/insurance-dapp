// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {InsuranceTypes} from "./InsuranceTypes.sol";

abstract contract InsuranceStorage {
    address public owner;

    uint256 internal _policyIdCounter;
    uint256 internal _claimIdCounter;

    mapping(uint256 => InsuranceTypes.Policy) public policies;
    mapping(uint256 => InsuranceTypes.Claim) public claims;
    mapping(address => uint256[]) public userPolicies;
    mapping(address => uint256[]) public userClaims;
    mapping(uint256 => uint256[]) public policyClaims;

    uint256[3][4] internal _policyConfig;

    uint256 public constant COVERAGE_PERIOD = 365 days;
    uint256 public constant PREMIUM_INTERVAL = 30 days;

    event PolicyPurchased(
        uint256 indexed policyId,
        address indexed holder,
        InsuranceTypes.PolicyType policyType,
        uint256 coverageAmount,
        uint256 premium
    );
    event PremiumPaid(uint256 indexed policyId, address indexed holder, uint256 amount, uint256 nextDue);
    event ClaimFiled(
        uint256 indexed claimId,
        uint256 indexed policyId,
        address indexed claimant,
        uint256 amount,
        string description
    );
    event ClaimApproved(uint256 indexed claimId, uint256 indexed policyId, address indexed claimant, uint256 payoutAmount);
    event ClaimRejected(uint256 indexed claimId, uint256 indexed policyId, string reason);
    event PolicyCancelled(uint256 indexed policyId, address indexed holder);
    event FundsWithdrawn(address indexed owner, uint256 amount);
    event PolicyRenewed(uint256 indexed policyId, address indexed holder, uint256 newEndDate);

    constructor() {
        owner = msg.sender;

        _policyConfig[0] = [5000000000000000, 50, 0];
        _policyConfig[1] = [8000000000000000, 40, 0];
        _policyConfig[2] = [10000000000000000, 100, 0];
        _policyConfig[3] = [6000000000000000, 60, 0];
    }
}
