import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  addMotorcycleOfferVerified,
  decideMoneyHunterApproval,
  generateMarketingCampaignForOffer,
  getAdminMoneyHunterDashboard,
  getMoneyHunterDb,
  getRequiredConnectionsStatus,
  markCommissionReceived,
  recordConfirmedSaleOrCommission,
  submitMotorcycleBuyerInquiry,
  trackReferralLinkClick,
  updateMoneyHunterScheduler,
  updateSellerPartnership,
} from '../src/server/moneyHunterAiEngine.ts';

async function main(): Promise<void> {
  const dbPath = path.resolve(process.cwd(), 'data', 'money_hunter.db');
  const backupPath = `${dbPath}.verify_bak`;
  const hadExistingDb = fs.existsSync(dbPath);
  if (hadExistingDb) {
    fs.copyFileSync(dbPath, backupPath);
  }

  try {
    const db = getMoneyHunterDb();

    // 1. Add motorcycle offer (non-network mode for offline deterministic test)
    const added = await addMotorcycleOfferVerified({
      modelName: 'Verify Bajaj Boxer BM 150',
      brand: 'Bajaj',
      priceEtb: 280000,
      condition: 'new',
      city: 'Addis Ababa',
      sellerName: 'Verify Addis Moto',
      sellerContact: 'partner@verifyaddismoto.et',
      sourceUrl: 'https://example.com/verify-boxer-bm150',
      verifyUrlLive: false,
    });
    assert.equal(added.created, true);
    assert.equal(added.offer.estimated_commission_etb, 0, 'Must be 0 before seller agrees commission');

    // Duplicate detection
    const dup = await addMotorcycleOfferVerified({
      modelName: 'Verify Bajaj Boxer BM 150',
      sourceUrl: 'https://example.com/verify-boxer-bm150',
      verifyUrlLive: false,
    });
    assert.equal(dup.created, false);
    assert.equal(dup.duplicate, true);

    // 2. Seller approval gate + agreed commission terms
    const snap1 = getAdminMoneyHunterDashboard();
    const pendingInvite = snap1.approvals.find(
      (a) => a.target_ref_uid === added.offer.seller_uid && a.action_type === 'seller_invitation'
    );
    assert.ok(pendingInvite, 'Seller invitation approval must be queued');
    decideMoneyHunterApproval(pendingInvite.approval_uid, 'approve', 'admin@verify.test');

    updateSellerPartnership(added.offer.seller_uid, {
      partnershipStatus: 'partner_agreed',
      agreedCommissionRate: 0.05,
      permissionGranted: true,
    });

    const snap2 = getAdminMoneyHunterDashboard();
    assert.equal(snap2.metrics.potentialCommissionsEtb, 14000, '5% of 280,000 ETB = 14,000 ETB');

    // 3. Bilingual ad & trackable referral link click
    const link = await generateMarketingCampaignForOffer(
      added.offer.offer_uid,
      'telegram',
      'http://localhost:3000',
      { skipAi: true }
    );
    assert.ok(link.ad_en.includes(link.ref_code));
    assert.ok(link.ad_am.includes(link.ref_code));
    const click = trackReferralLinkClick(link.ref_code, 'https://t.me', 'VerifyAgent');
    assert.equal(click.found, true);
    assert.equal(click.targetUrl, 'https://example.com/verify-boxer-bm150');

    // 4. Buyer inquiry consent check & matching
    assert.throws(() => {
      submitMotorcycleBuyerInquiry({
        buyerName: 'Test Buyer',
        buyerContact: '+251911000000',
        preferredModel: 'Bajaj Boxer',
        budgetEtb: 300000,
        city: 'Addis Ababa',
        consentGranted: false,
      });
    }, /consent/i);

    const inquiry = submitMotorcycleBuyerInquiry({
      buyerName: 'Test Buyer',
      buyerContact: '+251911000000',
      preferredModel: 'Bajaj Boxer',
      budgetEtb: 300000,
      city: 'Addis Ababa',
      consentGranted: true,
    });
    assert.equal(inquiry.matchedOffer?.offer_uid, added.offer.offer_uid);

    const snap3 = getAdminMoneyHunterDashboard();
    assert.equal(snap3.metrics.confirmedSales, 0, 'Buyer inquiry must NEVER count as confirmed sale');
    assert.equal(snap3.metrics.referralClicks, 1);

    // 5. Record confirmed sale + commission received
    const sale = recordConfirmedSaleOrCommission({
      offerUid: added.offer.offer_uid,
      sellerUid: added.offer.seller_uid,
      buyerUid: inquiry.buyer.buyer_uid,
      saleAmountEtb: 280000,
      commissionEtb: 14000,
      commissionRate: 0.05,
      status: 'sale_confirmed',
      receiptReference: 'SALE-VERIFY-1',
    });
    const snap4 = getAdminMoneyHunterDashboard();
    assert.equal(snap4.metrics.confirmedSales, 1);
    assert.equal(snap4.metrics.commissionsOwedEtb, 14000);
    assert.equal(snap4.metrics.actualMoneyReceivedEtb, 0);

    markCommissionReceived(sale.commission_uid, 'TELEBIRR-VERIFY-99');
    const snap5 = getAdminMoneyHunterDashboard();
    assert.equal(snap5.metrics.actualMoneyReceivedEtb, 14000);
    assert.equal(snap5.metrics.commissionsOwedEtb, 0);

    // 6. Scheduler & API connection status check
    const sched = updateMoneyHunterScheduler(false, 180);
    assert.equal(sched.enabled, false);
    const conns = getRequiredConnectionsStatus();
    assert.ok(conns.length >= 5);

    db.close();
    console.log('MONEY HUNTER AI verification passed cleanly.');
  } finally {
    if (hadExistingDb && fs.existsSync(backupPath)) {
      fs.copyFileSync(backupPath, dbPath);
      fs.unlinkSync(backupPath);
    } else if (!hadExistingDb && fs.existsSync(dbPath)) {
      fs.unlinkSync(dbPath);
    }
  }
  process.exit(0);
}

void main();
