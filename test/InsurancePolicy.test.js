const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("InsurancePolicy", function () {
  let insurance;
  let owner, user1, user2;

  const POLICY_TYPE = { Health: 0, Vehicle: 1, Life: 2, Property: 3 };
  const PREMIUMS = {
    0: ethers.parseEther("0.005"),  // Health
    1: ethers.parseEther("0.008"),  // Vehicle
    2: ethers.parseEther("0.010"),  // Life
    3: ethers.parseEther("0.006"),  // Property
  };

  beforeEach(async function () {
    [owner, user1, user2] = await ethers.getSigners();
    const InsurancePolicy = await ethers.getContractFactory("InsurancePolicy");
    insurance = await InsurancePolicy.deploy();
    await insurance.waitForDeployment();
  });

  // ─── Deployment ─────────────────────────────────────────────────────────────
  describe("Deployment", function () {
    it("should set the right owner", async function () {
      expect(await insurance.owner()).to.equal(owner.address);
    });

    it("should start with zero policies and claims", async function () {
      expect(await insurance.getTotalPolicies()).to.equal(0);
      expect(await insurance.getTotalClaims()).to.equal(0);
    });
  });

  // ─── Policy Purchase ─────────────────────────────────────────────────────────
  describe("Policy Purchase", function () {
    it("should allow purchasing a Health policy", async function () {
      const premium = PREMIUMS[0];
      const tx = await insurance.connect(user1).purchasePolicy(POLICY_TYPE.Health, { value: premium });
      const receipt = await tx.wait();

      const event = receipt.logs.find(log => {
        try { return insurance.interface.parseLog(log)?.name === "PolicyPurchased"; }
        catch { return false; }
      });
      expect(event).to.exist;

      const parsed = insurance.interface.parseLog(event);
      expect(parsed.args.holder).to.equal(user1.address);
      expect(parsed.args.policyType).to.equal(POLICY_TYPE.Health);
    });

    it("should allow purchasing a Life policy", async function () {
      const premium = PREMIUMS[2];
      await expect(
        insurance.connect(user1).purchasePolicy(POLICY_TYPE.Life, { value: premium })
      ).to.emit(insurance, "PolicyPurchased");
    });

    it("should reject purchase with insufficient premium", async function () {
      await expect(
        insurance.connect(user1).purchasePolicy(POLICY_TYPE.Health, { value: ethers.parseEther("0.001") })
      ).to.be.revertedWith("InsurancePolicy: insufficient premium payment");
    });

    it("should increment policy counter", async function () {
      await insurance.connect(user1).purchasePolicy(POLICY_TYPE.Health, { value: PREMIUMS[0] });
      await insurance.connect(user2).purchasePolicy(POLICY_TYPE.Vehicle, { value: PREMIUMS[1] });
      expect(await insurance.getTotalPolicies()).to.equal(2);
    });

    it("should track user policies", async function () {
      await insurance.connect(user1).purchasePolicy(POLICY_TYPE.Health, { value: PREMIUMS[0] });
      await insurance.connect(user1).purchasePolicy(POLICY_TYPE.Life, { value: PREMIUMS[2] });
      const policies = await insurance.getUserPolicies(user1.address);
      expect(policies.length).to.equal(2);
    });

    it("should set correct coverage amount", async function () {
      await insurance.connect(user1).purchasePolicy(POLICY_TYPE.Life, { value: PREMIUMS[2] });
      const policy = await insurance.getPolicy(1);
      // Life: 100x premium
      expect(policy.coverageAmount).to.equal(PREMIUMS[2] * 100n);
    });

    it("should refund overpayment", async function () {
      const overpay = ethers.parseEther("0.1");
      const balanceBefore = await ethers.provider.getBalance(user1.address);
      const tx = await insurance.connect(user1).purchasePolicy(POLICY_TYPE.Health, { value: overpay });
      const receipt = await tx.wait();
      const gasUsed = receipt.gasUsed * receipt.gasPrice;
      const balanceAfter = await ethers.provider.getBalance(user1.address);
      // Should have spent only premium + gas
      const spent = balanceBefore - balanceAfter - gasUsed;
      expect(spent).to.be.closeTo(PREMIUMS[0], ethers.parseEther("0.0001"));
    });
  });

  // ─── Premium Payments ────────────────────────────────────────────────────────
  describe("Premium Payments", function () {
    let policyId;

    beforeEach(async function () {
      const tx = await insurance.connect(user1).purchasePolicy(POLICY_TYPE.Health, { value: PREMIUMS[0] });
      await tx.wait();
      policyId = 1;
    });

    it("should allow paying premium", async function () {
      const tx = insurance.connect(user1).payPremium(policyId, { value: PREMIUMS[0] });
      await expect(tx).to.emit(insurance, "PremiumPaid");
      // Verify event has correct basic args (not timestamp which can vary by 1 block)
      const receipt = await (await tx).wait();
      const event = receipt.logs.find(log => {
        try { return insurance.interface.parseLog(log)?.name === "PremiumPaid"; }
        catch { return false; }
      });
      const parsed = insurance.interface.parseLog(event);
      expect(parsed.args.policyId).to.equal(policyId);
      expect(parsed.args.holder).to.equal(user1.address);
      expect(parsed.args.amount).to.equal(PREMIUMS[0]);
    });

    it("should reject premium from non-holder", async function () {
      await expect(
        insurance.connect(user2).payPremium(policyId, { value: PREMIUMS[0] })
      ).to.be.revertedWith("InsurancePolicy: caller is not the policy holder");
    });

    async function getNextDue() {
      const policy = await insurance.getPolicy(policyId);
      return policy.nextPremiumDue;
    }
  });

  // ─── Claims ──────────────────────────────────────────────────────────────────
  describe("Claims", function () {
    let policyId;
    const claimAmount = ethers.parseEther("0.1");
    const description = "Hospital visit claim";

    beforeEach(async function () {
      await insurance.connect(user1).purchasePolicy(POLICY_TYPE.Health, { value: PREMIUMS[0] });
      policyId = 1;
    });

    it("should allow filing a claim", async function () {
      await expect(
        insurance.connect(user1).fileClaim(policyId, description, claimAmount)
      ).to.emit(insurance, "ClaimFiled");

      expect(await insurance.getTotalClaims()).to.equal(1);
    });

    it("should reject claim for non-holder", async function () {
      await expect(
        insurance.connect(user2).fileClaim(policyId, description, claimAmount)
      ).to.be.revertedWith("InsurancePolicy: caller is not the policy holder");
    });

    it("should reject claim exceeding coverage", async function () {
      const tooMuch = ethers.parseEther("100");
      await expect(
        insurance.connect(user1).fileClaim(policyId, description, tooMuch)
      ).to.be.revertedWith("InsurancePolicy: claim exceeds coverage");
    });

    it("should reject duplicate pending claim", async function () {
      await insurance.connect(user1).fileClaim(policyId, description, claimAmount);
      await expect(
        insurance.connect(user1).fileClaim(policyId, "second claim", claimAmount)
      ).to.be.revertedWith("InsurancePolicy: pending claim exists");
    });
  });

  // ─── Claim Approval ──────────────────────────────────────────────────────────
  describe("Claim Approval", function () {
    let policyId, claimId;
    const claimAmount = ethers.parseEther("0.05");

    beforeEach(async function () {
      await insurance.connect(user1).purchasePolicy(POLICY_TYPE.Health, { value: PREMIUMS[0] });
      policyId = 1;
      await insurance.connect(user1).fileClaim(policyId, "Accident claim", claimAmount);
      claimId = 1;
      // Fund the contract so it can pay out
      await owner.sendTransaction({ to: await insurance.getAddress(), value: ethers.parseEther("1.0") });
    });

    it("should allow owner to approve claim and send payout", async function () {
      const balanceBefore = await ethers.provider.getBalance(user1.address);
      await expect(insurance.connect(owner).approveClaim(claimId))
        .to.emit(insurance, "ClaimApproved").withArgs(claimId, policyId, user1.address, claimAmount);
      const balanceAfter = await ethers.provider.getBalance(user1.address);
      expect(balanceAfter - balanceBefore).to.equal(claimAmount);
    });

    it("should not allow non-owner to approve claim", async function () {
      await expect(
        insurance.connect(user1).approveClaim(claimId)
      ).to.be.revertedWith("InsurancePolicy: caller is not the owner");
    });

    it("should allow owner to reject claim with reason", async function () {
      await expect(
        insurance.connect(owner).rejectClaim(claimId, "Insufficient documentation")
      ).to.emit(insurance, "ClaimRejected").withArgs(claimId, policyId, "Insufficient documentation");

      const claim = await insurance.getClaim(claimId);
      expect(claim.status).to.equal(2); // Rejected
    });

    it("should not allow approving already-resolved claim", async function () {
      await owner.sendTransaction({ to: await insurance.getAddress(), value: ethers.parseEther("1.0") });
      await insurance.connect(owner).approveClaim(claimId);
      await expect(
        insurance.connect(owner).approveClaim(claimId)
      ).to.be.revertedWith("InsurancePolicy: claim not pending");
    });
  });

  // ─── Policy Cancellation & Renewal ───────────────────────────────────────────
  describe("Policy Cancellation and Renewal", function () {
    it("should allow holder to cancel policy", async function () {
      await insurance.connect(user1).purchasePolicy(POLICY_TYPE.Vehicle, { value: PREMIUMS[1] });
      await expect(insurance.connect(user1).cancelPolicy(1))
        .to.emit(insurance, "PolicyCancelled").withArgs(1, user1.address);

      const policy = await insurance.getPolicy(1);
      expect(policy.status).to.equal(2); // Cancelled
    });

    it("should allow renewing an expired policy", async function () {
      await insurance.connect(user1).purchasePolicy(POLICY_TYPE.Property, { value: PREMIUMS[3] });
      await expect(
        insurance.connect(user1).renewPolicy(1, { value: PREMIUMS[3] })
      ).to.emit(insurance, "PolicyRenewed");
    });
  });

  // ─── Admin Functions ──────────────────────────────────────────────────────────
  describe("Admin Functions", function () {
    it("should allow owner to withdraw funds", async function () {
      await insurance.connect(user1).purchasePolicy(POLICY_TYPE.Health, { value: PREMIUMS[0] });
      const contractBalance = await insurance.getContractBalance();
      await expect(insurance.connect(owner).withdrawFunds(contractBalance))
        .to.emit(insurance, "FundsWithdrawn").withArgs(owner.address, contractBalance);
    });

    it("should not allow non-owner to withdraw funds", async function () {
      await expect(
        insurance.connect(user1).withdrawFunds(ethers.parseEther("0.001"))
      ).to.be.revertedWith("InsurancePolicy: caller is not the owner");
    });

    it("should allow ownership transfer", async function () {
      await insurance.connect(owner).transferOwnership(user2.address);
      expect(await insurance.owner()).to.equal(user2.address);
    });
  });
});
