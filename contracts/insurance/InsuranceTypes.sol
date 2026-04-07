// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

library InsuranceTypes {
    enum PolicyType {
        Health,
        Vehicle,
        Life,
        Property
    }

    enum PolicyStatus {
        Active,
        Expired,
        Cancelled
    }

    enum ClaimStatus {
        Pending,
        Approved,
        Rejected
    }

    struct Policy {
        uint256 id;
        address holder;
        PolicyType policyType;
        PolicyStatus status;
        uint256 coverageAmount;
        uint256 premiumAmount;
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
        uint256 claimAmount;
        uint256 filedAt;
        uint256 resolvedAt;
        string rejectionReason;
    }
}
