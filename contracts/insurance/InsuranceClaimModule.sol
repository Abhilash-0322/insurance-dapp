// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {InsuranceModifiers} from "./InsuranceModifiers.sol";
import {InsuranceTypes} from "./InsuranceTypes.sol";

abstract contract InsuranceClaimModule is InsuranceModifiers {
    function fileClaim(
        uint256 policyId,
        string calldata description,
        uint256 claimAmount
    ) external policyExists(policyId) onlyPolicyHolder(policyId) policyActive(policyId) returns (uint256) {
        InsuranceTypes.Policy storage policy = policies[policyId];
        require(claimAmount > 0, "InsurancePolicy: claim amount must be positive");
        require(claimAmount <= policy.coverageAmount, "InsurancePolicy: claim exceeds coverage");
        require(bytes(description).length > 0, "InsurancePolicy: description required");

        uint256[] storage pClaimIds = policyClaims[policyId];
        for (uint256 i = 0; i < pClaimIds.length; i++) {
            require(
                claims[pClaimIds[i]].status != InsuranceTypes.ClaimStatus.Pending,
                "InsurancePolicy: pending claim exists"
            );
        }

        _claimIdCounter++;
        uint256 claimId = _claimIdCounter;

        claims[claimId] = InsuranceTypes.Claim({
            id: claimId,
            policyId: policyId,
            claimant: msg.sender,
            status: InsuranceTypes.ClaimStatus.Pending,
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

    function approveClaim(uint256 claimId) external onlyOwner {
        InsuranceTypes.Claim storage claim = claims[claimId];
        require(claim.id != 0, "InsurancePolicy: claim does not exist");
        require(claim.status == InsuranceTypes.ClaimStatus.Pending, "InsurancePolicy: claim not pending");
        require(address(this).balance >= claim.claimAmount, "InsurancePolicy: insufficient contract balance");

        claim.status = InsuranceTypes.ClaimStatus.Approved;
        claim.resolvedAt = block.timestamp;

        payable(claim.claimant).transfer(claim.claimAmount);

        emit ClaimApproved(claimId, claim.policyId, claim.claimant, claim.claimAmount);
    }

    function rejectClaim(uint256 claimId, string calldata reason) external onlyOwner {
        InsuranceTypes.Claim storage claim = claims[claimId];
        require(claim.id != 0, "InsurancePolicy: claim does not exist");
        require(claim.status == InsuranceTypes.ClaimStatus.Pending, "InsurancePolicy: claim not pending");
        require(bytes(reason).length > 0, "InsurancePolicy: rejection reason required");

        claim.status = InsuranceTypes.ClaimStatus.Rejected;
        claim.resolvedAt = block.timestamp;
        claim.rejectionReason = reason;

        emit ClaimRejected(claimId, claim.policyId, reason);
    }
}
