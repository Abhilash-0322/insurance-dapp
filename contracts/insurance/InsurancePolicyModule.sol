// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {InsuranceModifiers} from "./InsuranceModifiers.sol";
import {InsuranceTypes} from "./InsuranceTypes.sol";

abstract contract InsurancePolicyModule is InsuranceModifiers {
    function purchasePolicy(InsuranceTypes.PolicyType policyType) external payable returns (uint256) {
        uint256 typeIndex = uint256(policyType);
        uint256 premiumAmount = _policyConfig[typeIndex][0];
        uint256 coverageMultiplier = _policyConfig[typeIndex][1];

        require(msg.value >= premiumAmount, "InsurancePolicy: insufficient premium payment");

        uint256 coverageAmount = premiumAmount * coverageMultiplier;
        _policyIdCounter++;
        uint256 policyId = _policyIdCounter;

        policies[policyId] = InsuranceTypes.Policy({
            id: policyId,
            holder: msg.sender,
            policyType: policyType,
            status: InsuranceTypes.PolicyStatus.Active,
            coverageAmount: coverageAmount,
            premiumAmount: premiumAmount,
            startDate: block.timestamp,
            endDate: block.timestamp + COVERAGE_PERIOD,
            nextPremiumDue: block.timestamp + PREMIUM_INTERVAL,
            totalPremiumPaid: msg.value,
            exists: true
        });

        userPolicies[msg.sender].push(policyId);

        if (msg.value > premiumAmount) {
            payable(msg.sender).transfer(msg.value - premiumAmount);
        }

        emit PolicyPurchased(policyId, msg.sender, policyType, coverageAmount, premiumAmount);
        return policyId;
    }

    function payPremium(uint256 policyId) external payable policyExists(policyId) onlyPolicyHolder(policyId) {
        InsuranceTypes.Policy storage policy = policies[policyId];
        require(policy.status == InsuranceTypes.PolicyStatus.Active, "InsurancePolicy: policy not active");
        require(msg.value >= policy.premiumAmount, "InsurancePolicy: insufficient premium");

        policy.totalPremiumPaid += policy.premiumAmount;
        policy.nextPremiumDue = block.timestamp + PREMIUM_INTERVAL;

        if (block.timestamp < policy.endDate) {
            policy.endDate += PREMIUM_INTERVAL;
        } else {
            policy.endDate = block.timestamp + PREMIUM_INTERVAL;
            policy.status = InsuranceTypes.PolicyStatus.Active;
        }

        if (msg.value > policy.premiumAmount) {
            payable(msg.sender).transfer(msg.value - policy.premiumAmount);
        }

        emit PremiumPaid(policyId, msg.sender, policy.premiumAmount, policy.nextPremiumDue);
    }

    function renewPolicy(uint256 policyId) external payable policyExists(policyId) onlyPolicyHolder(policyId) {
        InsuranceTypes.Policy storage policy = policies[policyId];
        require(
            policy.status != InsuranceTypes.PolicyStatus.Cancelled,
            "InsurancePolicy: cancelled policy cannot be renewed"
        );
        require(msg.value >= policy.premiumAmount, "InsurancePolicy: insufficient premium for renewal");

        policy.status = InsuranceTypes.PolicyStatus.Active;
        policy.startDate = block.timestamp;
        policy.endDate = block.timestamp + COVERAGE_PERIOD;
        policy.nextPremiumDue = block.timestamp + PREMIUM_INTERVAL;
        policy.totalPremiumPaid += policy.premiumAmount;

        if (msg.value > policy.premiumAmount) {
            payable(msg.sender).transfer(msg.value - policy.premiumAmount);
        }

        emit PolicyRenewed(policyId, msg.sender, policy.endDate);
    }

    function cancelPolicy(uint256 policyId) external policyExists(policyId) onlyPolicyHolder(policyId) {
        InsuranceTypes.Policy storage policy = policies[policyId];
        require(policy.status == InsuranceTypes.PolicyStatus.Active, "InsurancePolicy: policy not active");
        policy.status = InsuranceTypes.PolicyStatus.Cancelled;
        emit PolicyCancelled(policyId, msg.sender);
    }
}
