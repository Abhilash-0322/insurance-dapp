// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {InsuranceModifiers} from "./InsuranceModifiers.sol";
import {InsuranceTypes} from "./InsuranceTypes.sol";

abstract contract InsuranceAdminModule is InsuranceModifiers {
    function getPolicy(uint256 policyId) external view returns (InsuranceTypes.Policy memory) {
        require(policies[policyId].exists, "InsurancePolicy: policy does not exist");
        return policies[policyId];
    }

    function getClaim(uint256 claimId) external view returns (InsuranceTypes.Claim memory) {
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

    function getPolicyConfig(InsuranceTypes.PolicyType policyType)
        external
        view
        returns (uint256 premium, uint256 coverage)
    {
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

    function withdrawFunds(uint256 amount) external onlyOwner {
        require(amount <= address(this).balance, "InsurancePolicy: insufficient balance");
        payable(owner).transfer(amount);
        emit FundsWithdrawn(owner, amount);
    }

    function transferOwnership(address newOwner) external onlyOwner {
        require(newOwner != address(0), "InsurancePolicy: new owner is zero address");
        owner = newOwner;
    }

    receive() external payable {}

    fallback() external payable {}
}
