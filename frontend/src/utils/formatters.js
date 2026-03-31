import { ethers } from 'ethers';

export function safeFormatEther(value, fallback = '0.0') {
  if (value == null) return fallback;

  try {
    return ethers.formatEther(value);
  } catch (error) {
    console.warn('Unable to format ether value:', value, error);
    return fallback;
  }
}

export function normalizePolicy(policy, fallbackId = null) {
  if (!policy) return null;

  return {
    id: policy.id ?? policy[0] ?? fallbackId,
    holder: policy.holder ?? policy[1] ?? null,
    policyType: policy.policyType ?? policy[2] ?? null,
    status: policy.status ?? policy[3] ?? null,
    coverageAmount: policy.coverageAmount ?? policy[4] ?? null,
    premiumAmount: policy.premiumAmount ?? policy[5] ?? null,
    startDate: policy.startDate ?? policy[6] ?? null,
    endDate: policy.endDate ?? policy[7] ?? null,
    nextPremiumDue: policy.nextPremiumDue ?? policy[8] ?? null,
    totalPremiumPaid: policy.totalPremiumPaid ?? policy[9] ?? null,
    exists: policy.exists ?? policy[10] ?? null,
  };
}

export function normalizeClaim(claim, fallbackId = null) {
  if (!claim) return null;

  return {
    id: claim.id ?? claim[0] ?? fallbackId,
    policyId: claim.policyId ?? claim[1] ?? null,
    claimant: claim.claimant ?? claim[2] ?? null,
    status: claim.status ?? claim[3] ?? null,
    description: claim.description ?? claim[4] ?? '',
    claimAmount: claim.claimAmount ?? claim[5] ?? null,
    filedAt: claim.filedAt ?? claim[6] ?? null,
    resolvedAt: claim.resolvedAt ?? claim[7] ?? null,
    rejectionReason: claim.rejectionReason ?? claim[8] ?? '',
  };
}
