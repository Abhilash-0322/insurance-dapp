// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {InsuranceStorage} from "./InsuranceStorage.sol";
import {InsuranceTypes} from "./InsuranceTypes.sol";

abstract contract InsuranceModifiers is InsuranceStorage {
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
        require(
            policies[policyId].status == InsuranceTypes.PolicyStatus.Active,
            "InsurancePolicy: policy is not active"
        );
        require(block.timestamp <= policies[policyId].endDate, "InsurancePolicy: policy has expired");
        _;
    }
}
