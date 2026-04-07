// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {InsurancePolicyModule} from "./insurance/InsurancePolicyModule.sol";
import {InsuranceClaimModule} from "./insurance/InsuranceClaimModule.sol";
import {InsuranceAdminModule} from "./insurance/InsuranceAdminModule.sol";

/**
 * @title InsurancePolicy
 * @dev Full-featured decentralized insurance platform
 */
contract InsurancePolicy is InsurancePolicyModule, InsuranceClaimModule, InsuranceAdminModule {}
