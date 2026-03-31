// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title InsurancePolicy
 * @dev Full-featured decentralized insurance platform
 */
contract InsurancePolicy {
    address public owner;

    // ─── Enums ───────────────────────────────────────────────────────────────
    enum PolicyType { Health, Vehicle, Life, Property }
    enum PolicyStatus { Active, Expired, Cancelled }
    enum ClaimStatus { Pending, Approved, Rejected }

    // ─── Structs ─────────────────────────────────────────────────────────────
    struct Policy {
        uint256 id;
        address holder;
        PolicyType policyType;
        PolicyStatus status;
        uint256 coverageAmount;   // in wei
        uint256 premiumAmount;    // in wei (per period)
        uint256 startDate;
        uint256 endDate;
        uint256 nextPremiumDue;
        uint256 totalPremiumPaid;
        bool exists;
    }

    struct Claim {
        uint256 id;
        uint256 policyId;
        address claimant;
        ClaimStatus status;
        string description;
        uint256 claimAmount;      // in wei
        uint256 filedAt;
        uint256 resolvedAt;
        string rejectionReason;
    }

    // ─── Storage ─────────────────────────────────────────────────────────────
    uint256 private _policyIdCounter;
    uint256 private _claimIdCounter;

    mapping(uint256 => Policy) public policies;
    mapping(uint256 => Claim) public claims;
    mapping(address => uint256[]) public userPolicies;
    mapping(address => uint256[]) public userClaims;
    mapping(uint256 => uint256[]) public policyClaims; // policyId => claimIds

    // Policy type configs: [coverage multiplier x10, duration in days, premium in 0.001 ETH units]
    uint256[3][4] private _policyConfig;

    uint256 public constant COVERAGE_PERIOD = 365 days;
    uint256 public constant PREMIUM_INTERVAL = 30 days;

    // ─── Events ──────────────────────────────────────────────────────────────
    event PolicyPurchased(uint256 indexed policyId, address indexed holder, PolicyType policyType, uint256 coverageAmount, uint256 premium);
    event PremiumPaid(uint256 indexed policyId, address indexed holder, uint256 amount, uint256 nextDue);
    event ClaimFiled(uint256 indexed claimId, uint256 indexed policyId, address indexed claimant, uint256 amount, string description);
    event ClaimApproved(uint256 indexed claimId, uint256 indexed policyId, address indexed claimant, uint256 payoutAmount);
    event ClaimRejected(uint256 indexed claimId, uint256 indexed policyId, string reason);
    event PolicyCancelled(uint256 indexed policyId, address indexed holder);
    event FundsWithdrawn(address indexed owner, uint256 amount);
    event PolicyRenewed(uint256 indexed policyId, address indexed holder, uint256 newEndDate);

    // ─── Modifiers ───────────────────────────────────────────────────────────
    modifier onlyOwner() {
        require(msg.sender == owner, "InsurancePolicy: caller is not the owner");
        _;
    }

    modifier policyExists(uint256 policyId) {
        require(policies[policyId].exists, "InsurancePolicy: policy does not exist");
        _;
    }

    modifier onlyPolicyHolder(uint256 policyId) {
        require(policies[policyId].holder == msg.sender, "InsurancePolicy: caller is not the policy holder");
        _;
    }

    modifier policyActive(uint256 policyId) {
        require(policies[policyId].status == PolicyStatus.Active, "InsurancePolicy: policy is not active");
        require(block.timestamp <= policies[policyId].endDate, "InsurancePolicy: policy has expired");
        _;
    }

    // ─── Constructor ─────────────────────────────────────────────────────────
    constructor() {
        owner = msg.sender;

        // [premiumWei (0.005, 0.008, 0.01, 0.006 ETH), coverageMultiplier x10, placeholder]
        // Health:   premium = 0.005 ETH, coverage = 50x premium = 0.25 ETH
        // Vehicle:  premium = 0.008 ETH, coverage = 40x premium = 0.32 ETH
        // Life:     premium = 0.010 ETH, coverage = 100x premium = 1.0 ETH
        // Property: premium = 0.006 ETH, coverage = 60x premium = 0.36 ETH
        _policyConfig[0] = [5000000000000000,  50, 0]; // Health
        _policyConfig[1] = [8000000000000000,  40, 0]; // Vehicle
        _policyConfig[2] = [10000000000000000, 100, 0]; // Life
        _policyConfig[3] = [6000000000000000,  60, 0]; // Property
    }

    // ─── Policy Functions ─────────────────────────────────────────────────────

    /**
     * @dev Purchase a new insurance policy
     * @param policyType Type of policy (Health/Vehicle/Life/Property)
     */
    function purchasePolicy(PolicyType policyType) external payable returns (uint256) {
        uint256 typeIndex = uint256(policyType);
        uint256 premiumAmount = _policyConfig[typeIndex][0];
        uint256 coverageMultiplier = _policyConfig[typeIndex][1];

        require(msg.value >= premiumAmount, "InsurancePolicy: insufficient premium payment");

        uint256 coverageAmount = premiumAmount * coverageMultiplier;
        _policyIdCounter++;
        uint256 policyId = _policyIdCounter;

        policies[policyId] = Policy({
            id: policyId,
            holder: msg.sender,
            policyType: policyType,
            status: PolicyStatus.Active,
            coverageAmount: coverageAmount,
            premiumAmount: premiumAmount,
            startDate: block.timestamp,
            endDate: block.timestamp + COVERAGE_PERIOD,
            nextPremiumDue: block.timestamp + PREMIUM_INTERVAL,
            totalPremiumPaid: msg.value,
            exists: true
        });

        userPolicies[msg.sender].push(policyId);

        // Refund excess payment
        if (msg.value > premiumAmount) {
            payable(msg.sender).transfer(msg.value - premiumAmount);
        }

        emit PolicyPurchased(policyId, msg.sender, policyType, coverageAmount, premiumAmount);
        return policyId;
    }

    /**
     * @dev Pay monthly premium to keep policy active
     * @param policyId ID of the policy to pay premium for
     */
    function payPremium(uint256 policyId)
        external
        payable
        policyExists(policyId)
        onlyPolicyHolder(policyId)
    {
        Policy storage policy = policies[policyId];
        require(policy.status == PolicyStatus.Active, "InsurancePolicy: policy not active");
        require(msg.value >= policy.premiumAmount, "InsurancePolicy: insufficient premium");

        policy.totalPremiumPaid += policy.premiumAmount;
        policy.nextPremiumDue = block.timestamp + PREMIUM_INTERVAL;
        // Extend end date if payment is early or on time
        if (block.timestamp < policy.endDate) {
            policy.endDate += PREMIUM_INTERVAL;
        } else {
            policy.endDate = block.timestamp + PREMIUM_INTERVAL;
            policy.status = PolicyStatus.Active;
        }

        if (msg.value > policy.premiumAmount) {
            payable(msg.sender).transfer(msg.value - policy.premiumAmount);
        }

        emit PremiumPaid(policyId, msg.sender, policy.premiumAmount, policy.nextPremiumDue);
    }

    /**
     * @dev Renew an expired policy
     * @param policyId ID of the expired policy
     */
    function renewPolicy(uint256 policyId)
        external
        payable
        policyExists(policyId)
        onlyPolicyHolder(policyId)
    {
        Policy storage policy = policies[policyId];
        require(policy.status != PolicyStatus.Cancelled, "InsurancePolicy: cancelled policy cannot be renewed");
        require(msg.value >= policy.premiumAmount, "InsurancePolicy: insufficient premium for renewal");

        policy.status = PolicyStatus.Active;
        policy.startDate = block.timestamp;
        policy.endDate = block.timestamp + COVERAGE_PERIOD;
        policy.nextPremiumDue = block.timestamp + PREMIUM_INTERVAL;
        policy.totalPremiumPaid += policy.premiumAmount;

        if (msg.value > policy.premiumAmount) {
            payable(msg.sender).transfer(msg.value - policy.premiumAmount);
        }

        emit PolicyRenewed(policyId, msg.sender, policy.endDate);
    }

    /**
     * @dev Cancel a policy voluntarily
     * @param policyId ID of the policy to cancel
     */
    function cancelPolicy(uint256 policyId)
        external
        policyExists(policyId)
        onlyPolicyHolder(policyId)
    {
        Policy storage policy = policies[policyId];
        require(policy.status == PolicyStatus.Active, "InsurancePolicy: policy not active");
        policy.status = PolicyStatus.Cancelled;
        emit PolicyCancelled(policyId, msg.sender);
    }

    // ─── Claim Functions ──────────────────────────────────────────────────────

    /**
     * @dev File a new insurance claim
     * @param policyId ID of the policy to claim against
     * @param description Description of the claim
     * @param claimAmount Amount being claimed in wei
     */
    function fileClaim(
        uint256 policyId,
        string calldata description,
        uint256 claimAmount
    )
        external
        policyExists(policyId)
        onlyPolicyHolder(policyId)
        policyActive(policyId)
        returns (uint256)
    {
        Policy storage policy = policies[policyId];
        require(claimAmount > 0, "InsurancePolicy: claim amount must be positive");
        require(claimAmount <= policy.coverageAmount, "InsurancePolicy: claim exceeds coverage");
        require(bytes(description).length > 0, "InsurancePolicy: description required");

        // Check no pending claim exists for this policy
        uint256[] storage pClaimIds = policyClaims[policyId];
        for (uint256 i = 0; i < pClaimIds.length; i++) {
            require(claims[pClaimIds[i]].status != ClaimStatus.Pending, "InsurancePolicy: pending claim exists");
        }

        _claimIdCounter++;
        uint256 claimId = _claimIdCounter;

        claims[claimId] = Claim({
            id: claimId,
            policyId: policyId,
            claimant: msg.sender,
            status: ClaimStatus.Pending,
            description: description,
            claimAmount: claimAmount,
            filedAt: block.timestamp,
            resolvedAt: 0,
            rejectionReason: ""
        });

        userClaims[msg.sender].push(claimId);
        policyClaims[policyId].push(claimId);

        emit ClaimFiled(claimId, policyId, msg.sender, claimAmount, description);
        return claimId;
    }

    /**
     * @dev Approve a claim and send payout (admin only)
     * @param claimId ID of the claim to approve
     */
    function approveClaim(uint256 claimId) external onlyOwner {
        Claim storage claim = claims[claimId];
        require(claim.id != 0, "InsurancePolicy: claim does not exist");
        require(claim.status == ClaimStatus.Pending, "InsurancePolicy: claim not pending");
        require(address(this).balance >= claim.claimAmount, "InsurancePolicy: insufficient contract balance");

        claim.status = ClaimStatus.Approved;
        claim.resolvedAt = block.timestamp;

        payable(claim.claimant).transfer(claim.claimAmount);

        emit ClaimApproved(claimId, claim.policyId, claim.claimant, claim.claimAmount);
    }

    /**
     * @dev Reject a claim (admin only)
     * @param claimId ID of the claim to reject
     * @param reason Reason for rejection
     */
    function rejectClaim(uint256 claimId, string calldata reason) external onlyOwner {
        Claim storage claim = claims[claimId];
        require(claim.id != 0, "InsurancePolicy: claim does not exist");
        require(claim.status == ClaimStatus.Pending, "InsurancePolicy: claim not pending");
        require(bytes(reason).length > 0, "InsurancePolicy: rejection reason required");

        claim.status = ClaimStatus.Rejected;
        claim.resolvedAt = block.timestamp;
        claim.rejectionReason = reason;

        emit ClaimRejected(claimId, claim.policyId, reason);
    }

    // ─── View Functions ───────────────────────────────────────────────────────

    function getPolicy(uint256 policyId) external view returns (Policy memory) {
        require(policies[policyId].exists, "InsurancePolicy: policy does not exist");
        return policies[policyId];
    }

    function getClaim(uint256 claimId) external view returns (Claim memory) {
        require(claims[claimId].id != 0, "InsurancePolicy: claim does not exist");
        return claims[claimId];
    }

    function getUserPolicies(address user) external view returns (uint256[] memory) {
        return userPolicies[user];
    }

    function getUserClaims(address user) external view returns (uint256[] memory) {
        return userClaims[user];
    }

    function getPolicyClaims(uint256 policyId) external view returns (uint256[] memory) {
        return policyClaims[policyId];
    }

    function getPolicyConfig(PolicyType policyType) external view returns (uint256 premium, uint256 coverage) {
        uint256 idx = uint256(policyType);
        premium = _policyConfig[idx][0];
        coverage = _policyConfig[idx][0] * _policyConfig[idx][1];
    }

    function getTotalPolicies() external view returns (uint256) {
        return _policyIdCounter;
    }

    function getTotalClaims() external view returns (uint256) {
        return _claimIdCounter;
    }

    function getContractBalance() external view returns (uint256) {
        return address(this).balance;
    }

    function isExpired(uint256 policyId) external view policyExists(policyId) returns (bool) {
        return block.timestamp > policies[policyId].endDate;
    }

    // ─── Admin Functions ──────────────────────────────────────────────────────

    /**
     * @dev Withdraw funds from contract (admin only)
     */
    function withdrawFunds(uint256 amount) external onlyOwner {
        require(amount <= address(this).balance, "InsurancePolicy: insufficient balance");
        payable(owner).transfer(amount);
        emit FundsWithdrawn(owner, amount);
    }

    function transferOwnership(address newOwner) external onlyOwner {
        require(newOwner != address(0), "InsurancePolicy: new owner is zero address");
        owner = newOwner;
    }

    // ─── Fallback ─────────────────────────────────────────────────────────────
    receive() external payable {}
    fallback() external payable {}
}
