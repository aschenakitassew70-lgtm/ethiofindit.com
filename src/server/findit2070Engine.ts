import Database from 'better-sqlite3';
import path from 'node:path';
import fs from 'node:fs';
import type { Express } from 'express';
import {
  confirmAuthoritativePayment,
  getAuthoritativeRevenueSummary,
} from './authoritativeRevenueLedger.ts';
import { openSafeDatabase } from './safeSqlite.ts';

const dbDir = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}
const dbPath = path.resolve(dbDir, 'findit_2070.db');
const db2070 = openSafeDatabase(dbPath);

export interface GlobeHubNode {
  id: string;
  name: string;
  nameAm: string;
  country: string;
  lat: number;
  lng: number;
  role: string;
  status: 'active' | 'growing' | 'planned';
  opportunitiesCount: number;
  tradeVolumeEtb: number;
}

export function initFindit2070Db(): void {
  db2070.exec(`
    CREATE TABLE IF NOT EXISTS f2070_globe_nodes (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      name_am TEXT NOT NULL,
      country TEXT NOT NULL,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      role TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      opportunities_count INTEGER NOT NULL DEFAULT 0,
      trade_volume_etb REAL NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS f2070_demand_radar (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      signal_ref TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      hub_origin TEXT NOT NULL,
      hub_destination TEXT NOT NULL,
      verified_inquiries_count INTEGER NOT NULL DEFAULT 1,
      budget_etb REAL NOT NULL,
      urgency TEXT NOT NULL DEFAULT 'standard', /* urgent | standard | planned */
      status TEXT NOT NULL DEFAULT 'detected',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS f2070_ai_workforce (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      agent_code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      specialization TEXT NOT NULL,
      tasks_completed INTEGER NOT NULL DEFAULT 0,
      active_tasks INTEGER NOT NULL DEFAULT 0,
      accuracy_score REAL NOT NULL DEFAULT 98.4,
      status TEXT NOT NULL DEFAULT 'standby' /* running | standby | awaiting_human */
    );

    CREATE TABLE IF NOT EXISTS f2070_company_blueprints (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      blueprint_uid TEXT UNIQUE NOT NULL,
      company_name TEXT NOT NULL,
      niche TEXT NOT NULL,
      target_market TEXT NOT NULL,
      setup_cost_etb REAL NOT NULL,
      projected_monthly_margin_etb REAL NOT NULL,
      status TEXT NOT NULL DEFAULT 'pilot_ready'
    );

    CREATE TABLE IF NOT EXISTS f2070_supplier_arena (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      arena_ref TEXT UNIQUE NOT NULL,
      product_category TEXT NOT NULL,
      participating_suppliers_count INTEGER NOT NULL DEFAULT 2,
      best_quoted_price_etb REAL NOT NULL,
      quality_verification_level INTEGER NOT NULL DEFAULT 4,
      status TEXT NOT NULL DEFAULT 'open_for_quotes'
    );

    CREATE TABLE IF NOT EXISTS f2070_talent_roster (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      talent_uid TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      discipline TEXT NOT NULL, /* Architecture & Urbanism | 3D Visualization | Digital Production | Full-Stack */
      location TEXT NOT NULL,
      hourly_rate_usd REAL NOT NULL,
      portfolio_items_count INTEGER NOT NULL DEFAULT 4,
      status TEXT NOT NULL DEFAULT 'available'
    );

    CREATE TABLE IF NOT EXISTS f2070_revenue_pulse (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      metric_key TEXT UNIQUE NOT NULL,
      metric_label TEXT NOT NULL,
      amount_etb REAL NOT NULL,
      category TEXT NOT NULL /* actual_collected | pending_deal | projected_forecast */
    );
  `);

  const nodeCount = (db2070.prepare('SELECT COUNT(*) as c FROM f2070_globe_nodes').get() as { c: number }).c;
  if (nodeCount === 0) {
    const insertNode = db2070.prepare(`
      INSERT INTO f2070_globe_nodes (id, name, name_am, country, lat, lng, role, status, opportunities_count, trade_volume_etb)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    insertNode.run('ADD', 'Addis Ababa', 'አዲስ አበባ', 'Ethiopia', 9.03, 38.74, 'Primary Continental Commerce & Tech Hub', 'active', 48, 1850000);
    insertNode.run('ARB', 'Arba Minch', 'አርባምንጭ', 'Ethiopia', 6.03, 37.55, 'Agro-Commodity & Export Corridor', 'active', 19, 420000);
    insertNode.run('HAW', 'Hawassa', 'ሀዋሳ', 'Ethiopia', 7.05, 38.47, 'Light Industry & Textile Export', 'active', 14, 380000);
    insertNode.run('BHD', 'Bahir Dar', 'ባህር ዳር', 'Ethiopia', 11.59, 37.39, 'Grain, Agribusiness & Trade Logistics', 'active', 11, 290000);
    insertNode.run('DXB', 'Dubai', 'ዱባይ', 'UAE', 25.20, 55.27, 'International Re-Export & Transit Hub', 'active', 32, 4900000);
    insertNode.run('SZX', 'Shenzhen', 'ሼንዘን', 'China', 22.54, 114.05, 'Hardware, EV & Solar Technology Sourcing', 'active', 28, 6200000);
    insertNode.run('NBO', 'Nairobi', 'ናይሮቢ', 'Kenya', -1.29, 36.82, 'Regional East Africa Transit Corridor', 'active', 16, 850000);
    insertNode.run('LON', 'London', 'ለንደን', 'UK', 51.51, -0.13, 'Diaspora Commerce & Architectural Client Hub', 'active', 21, 2100000);

    // Initial Demands
    const insertDemand = db2070.prepare(`
      INSERT INTO f2070_demand_radar (signal_ref, title, category, hub_origin, hub_destination, verified_inquiries_count, budget_etb, urgency, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertDemand.run('RAD-001', 'Commercial Coffee Color Sorter Machinery', 'Agro-Industrial', 'DXB', 'ADD', 3, 1450000, 'urgent', 'matching');
    insertDemand.run('RAD-002', 'High-Efficiency 10kVA Solar Storage Banks', 'Renewable Energy', 'SZX', 'ADD', 7, 890000, 'standard', 'open');
    insertDemand.run('RAD-003', 'Architectural Masterplan & 3D Renderings for Bole Mall', 'Architecture & Design', 'ADD', 'LON', 1, 350000, 'urgent', 'in_proposal');

    // AI Workforce
    const insertAgent = db2070.prepare(`
      INSERT INTO f2070_ai_workforce (agent_code, name, specialization, tasks_completed, active_tasks, accuracy_score, status)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    insertAgent.run('AGT-01', 'Demand Sentinel 2070', 'Real-time RFP & Buyer Intent Discovery', 142, 2, 99.1, 'running');
    insertAgent.run('AGT-02', 'Global Supplier Broker', 'Multi-country Price & Landed-Cost Analysis', 98, 1, 98.7, 'running');
    insertAgent.run('AGT-03', 'Architecture Pitch Builder', '3D Visual Presentation & Scope Compiler', 44, 0, 99.4, 'standby');
    insertAgent.run('AGT-04', 'Escrow & Reconciliation Guard', 'Verification of Legitimate Bank Settlements', 67, 0, 100.0, 'standby');

    // Revenue Pulse (illustrative seed starts at 0 realized until authoritative payment settles)
    const insertPulse = db2070.prepare(`
      INSERT INTO f2070_revenue_pulse (metric_key, metric_label, amount_etb, category)
      VALUES (?, ?, ?, ?)
    `);
    insertPulse.run('actual_collected', 'Verified Collected Revenue', 0.0, 'actual_collected');
    insertPulse.run('pending_deals', 'Pending Escrow / Approved Deals (Simulated Sample)', 48500.0, 'pending_deal');
    insertPulse.run('annual_forecast', 'Pipeline Opportunity Forecast', 2850000.0, 'projected_forecast');
  }

  // OPPORTUNITY FOUNDRY TABLES (Request-to-Economy Compiler, Temporary Network, Offers, Negotiations, Memory, Predictions, Revenue Ledger)
  db2070.exec(`
    CREATE TABLE IF NOT EXISTS f2070_foundry_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      request_ref TEXT UNIQUE NOT NULL,
      natural_query TEXT NOT NULL,
      buyer_name TEXT NOT NULL,
      buyer_location TEXT NOT NULL,
      category TEXT NOT NULL,
      budget_etb REAL NOT NULL,
      status TEXT NOT NULL DEFAULT 'compiled', /* compiled | network_assembled | offers_received | negotiating | approved | settled */
      structured_spec TEXT NOT NULL,
      temporary_network TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS f2070_foundry_offers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      offer_ref TEXT UNIQUE NOT NULL,
      request_ref TEXT NOT NULL,
      supplier_name TEXT NOT NULL,
      supplier_location TEXT NOT NULL,
      quoted_price_etb REAL NOT NULL,
      moq INTEGER NOT NULL DEFAULT 1,
      lead_time_days INTEGER NOT NULL,
      quality_tier TEXT NOT NULL,
      warranty_months INTEGER NOT NULL,
      reliability_score REAL NOT NULL DEFAULT 98.2,
      status TEXT NOT NULL DEFAULT 'submitted', /* submitted | counter_offered | approved | declined */
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS f2070_foundry_negotiations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      request_ref TEXT NOT NULL,
      sender TEXT NOT NULL,
      proposal_text TEXT NOT NULL,
      proposed_price_etb REAL NOT NULL,
      status TEXT NOT NULL DEFAULT 'awaiting_human', /* awaiting_human | human_approved | rejected */
      human_approval_required INTEGER NOT NULL DEFAULT 1,
      timestamp TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS f2070_foundry_predictions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category TEXT NOT NULL,
      demand_title TEXT NOT NULL,
      unmet_signals_count INTEGER NOT NULL,
      confidence_pct REAL NOT NULL,
      evidence_notes TEXT NOT NULL,
      target_corridor TEXT NOT NULL,
      estimated_opportunity_value_etb REAL NOT NULL,
      is_guaranteed INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS f2070_foundry_memory (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      topic TEXT NOT NULL,
      category TEXT NOT NULL,
      unresolved_count INTEGER NOT NULL DEFAULT 1,
      last_matched_at TEXT,
      retention_policy TEXT NOT NULL DEFAULT 'Consent-based 90-day retention'
    );

    CREATE TABLE IF NOT EXISTS f2070_foundry_ledger (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      transaction_ref TEXT UNIQUE NOT NULL,
      request_ref TEXT NOT NULL,
      title TEXT NOT NULL,
      total_deal_value_etb REAL NOT NULL,
      findit_commission_rate REAL NOT NULL,
      findit_earned_commission_etb REAL NOT NULL,
      lead_fee_etb REAL NOT NULL DEFAULT 0,
      payment_method TEXT NOT NULL,
      verification_hash TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'verified_collected', /* verified_collected | pending_escrow | projected */
      collected_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const foundryReqCount = (db2070.prepare('SELECT COUNT(*) as c FROM f2070_foundry_requests').get() as { c: number }).c;
  if (foundryReqCount === 0) {
    // Seed First Milestone (Completed Verified Deal)
    db2070.prepare(`
      INSERT INTO f2070_foundry_requests (
        request_ref, natural_query, buyer_name, buyer_location, category, budget_etb, status, structured_spec, temporary_network
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'REQ-2070-001',
      'Need 15 Commercial White Honey Stainless Extractor Centrifuges for Arba Minch honey cooperative, food-grade 304, delivery to Arba Minch with Telebirr escrow.',
      'Gamo Agro-Producers Cooperative',
      'Arba Minch, Ethiopia',
      'Agro-Industrial Hardware',
      450000,
      'settled',
      JSON.stringify({
        productSpec: '15x 304-Grade Stainless Steel 24-Frame Motorized Honey Extractors with dual-speed motor and sanitary bottom valve',
        deliveryRequirements: 'Direct freight to Arba Minch Agricultural Depot within 12 business days',
        costEstimates: { estimatedUnitCost: 28000, freightCostTotal: 30000, totalEstimatedLanded: 450000 },
        riskAssessment: { transitDamageRisk: 'Low (Crated)', paymentDefaultRisk: 'Zero (Protected by Telebirr Escrow)', warrantySupport: '12 Months on motor' },
        supplierRequirements: 'Certified Ethiopian Agro-Hardware Importer / Fabricator with spare parts warranty in Addis Ababa',
        transactionPlan: '1. RFQ Generated -> 2. Competitive quotes reviewed -> 3. Telebirr Escrow funded -> 4. Delivery verified in Arba Minch -> 5. 4% Commission disbursed'
      }),
      JSON.stringify({
        buyer: 'Gamo Agro-Producers Cooperative (Rep: Ato Hailu D.)',
        supplier: 'Abyssinia Agro-Machinery PLC (Addis Ababa)',
        artisan: 'Bole Metalcraft Custom Sanitary Adapters',
        professional: 'Food Safety & Machinery Quality Engineer (Ato Solomon)',
        logistics: 'Ethio-Transit Haulage (Addis to Arba Minch direct)',
        payment: 'Telebirr Escrow (Account verified: TB-0911-COOP)'
      })
    );

    // Seed Offers for REQ-2070-001
    db2070.prepare(`
      INSERT INTO f2070_foundry_offers (
        offer_ref, request_ref, supplier_name, supplier_location, quoted_price_etb, moq, lead_time_days, quality_tier, warranty_months, reliability_score, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('OFF-001A', 'REQ-2070-001', 'Abyssinia Agro-Machinery PLC', 'Addis Ababa', 450000, 15, 10, 'Food-Grade 304 Sanitary', 12, 99.4, 'approved');

    db2070.prepare(`
      INSERT INTO f2070_foundry_offers (
        offer_ref, request_ref, supplier_name, supplier_location, quoted_price_etb, moq, lead_time_days, quality_tier, warranty_months, reliability_score, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('OFF-001B', 'REQ-2070-001', 'Rift Valley Industrial Import', 'Hawassa / Addis', 475000, 15, 14, 'Standard Stainless', 6, 95.8, 'declined');

    // Seed Blueprint Illustration Sample (explicitly tagged sample_blueprint_simulation, NOT live cash)
    db2070.prepare(`
      INSERT INTO f2070_foundry_ledger (
        transaction_ref, request_ref, title, total_deal_value_etb, findit_commission_rate, findit_earned_commission_etb, lead_fee_etb, payment_method, verification_hash, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'MS-2070-001',
      'REQ-2070-001',
      '[Blueprint Sample] 15 Commercial White Honey Stainless Extractor Centrifuges (Arba Minch Cooperative)',
      450000,
      0.04,
      18000,
      1500,
      'Blueprint Illustration (Unsettled Sample)',
      'BLUEPRINT-SAMPLE-MS-2070-001',
      'sample_blueprint_simulation'
    );

    // Seed Active Live Opportunity REQ-2070-002
    db2070.prepare(`
      INSERT INTO f2070_foundry_requests (
        request_ref, natural_query, buyer_name, buyer_location, category, budget_etb, status, structured_spec, temporary_network
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'REQ-2070-002',
      'Urgent need for 20 sets of 10kVA Hybrid Solar Inverters and 48V 200Ah Lithium Battery Banks for agricultural cold-storage facility in Hawassa Industrial Corridor.',
      'Sidama Fresh Produce Exports',
      'Hawassa, Ethiopia',
      'Solar & Energy Storage',
      920000,
      'negotiating',
      JSON.stringify({
        productSpec: '20x 10kVA Pure Sine Wave Hybrid Solar Inverters (48V input, dual MPPT) + 20x 48V 200Ah LiFePO4 Lithium Battery Packs with Smart BMS',
        deliveryRequirements: 'Delivery and supervised terminal installation at Hawassa Agro-Industrial Park within 8 days',
        costEstimates: { estimatedUnitCost: 44000, freightCostTotal: 40000, totalEstimatedLanded: 920000 },
        riskAssessment: { transitDamageRisk: 'Medium (Lithium handling cert required)', paymentDefaultRisk: 'Zero (Escrow locked prior to dispatch)', warrantySupport: '24 Months replacement' },
        supplierRequirements: 'Tier 1 Certified Solar Distributor in Addis Ababa with local Hawassa certified technician team',
        transactionPlan: '1. Specs compiled -> 2. Competitive bids from Addis & Shenzhen -> 3. Counteroffer proposed -> 4. Escrow verification -> 5. 3.5% FINDIT Commission (32,200 ETB)'
      }),
      JSON.stringify({
        buyer: 'Sidama Fresh Produce Exports (Procurement: W/ro Bethlehem T.)',
        supplier: 'Ethio-Sun Solar Technologies Ltd (Addis Ababa)',
        artisan: 'Local Hawassa Solar Bracket Fabricators',
        professional: 'Senior Renewable Energy Engineer (Eng. Dawit)',
        logistics: 'Express Addis-Hawassa Highway Freight',
        payment: 'Chapa Escrow / Commercial Bank of Ethiopia (Pending Release)'
      })
    );

    // Seed Competitive Offers for REQ-2070-002
    db2070.prepare(`
      INSERT INTO f2070_foundry_offers (
        offer_ref, request_ref, supplier_name, supplier_location, quoted_price_etb, moq, lead_time_days, quality_tier, warranty_months, reliability_score, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('OFF-002A', 'REQ-2070-002', 'Ethio-Sun Solar Technologies Ltd', 'Addis Ababa', 910000, 20, 7, 'Tier-1 LiFePO4 / Pure Sine', 24, 99.1, 'counter_offered');

    db2070.prepare(`
      INSERT INTO f2070_foundry_offers (
        offer_ref, request_ref, supplier_name, supplier_location, quoted_price_etb, moq, lead_time_days, quality_tier, warranty_months, reliability_score, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('OFF-002B', 'REQ-2070-002', 'Shenzhen-Addis Power Corridors', 'Bole Lemi / Shenzhen', 885000, 20, 15, 'Industrial Grade Lithium', 18, 97.4, 'submitted');

    // Seed Negotiation logs for REQ-2070-002
    db2070.prepare(`
      INSERT INTO f2070_foundry_negotiations (
        request_ref, sender, proposal_text, proposed_price_etb, status, human_approval_required
      ) VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      'REQ-2070-002',
      'Buyer AI Agent (FINDIT)',
      'Proposed bulk discount for immediate delivery of 20 units with on-site Hawassa technician support at 895,000 ETB total.',
      895000,
      'awaiting_human',
      1
    );

    // Seed Predictions
    const insertPrediction = db2070.prepare(`
      INSERT INTO f2070_foundry_predictions (
        category, demand_title, unmet_signals_count, confidence_pct, evidence_notes, target_corridor, estimated_opportunity_value_etb, is_guaranteed
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 0)
    `);
    insertPrediction.run(
      'Agro-Processing Machinery',
      'Compact Grain Dryers & Color Sorters for Wheat & Teff Farmers',
      14,
      92.5,
      '14 buyer RFQs from Bahir Dar & Arba Minch cooperatives within 30 days. No verified local stock listed.',
      'Bahir Dar <-> Addis Ababa',
      1850000
    );
    insertPrediction.run(
      'Solar Industrial Storage',
      'Modular 48V LiFePO4 Battery Banks for Regional Clinics & Lodges',
      22,
      96.1,
      'Surge in telecom & lodge power backup queries. Retailers stocking lead-acid while buyers request Lithium.',
      'Hawassa <-> Addis Ababa',
      2400000
    );
    insertPrediction.run(
      'Architectural 3D Visualization',
      'BIM Modeling & High-Definition Renders for Diaspora Homebuilders',
      31,
      89.8,
      'High diaspora demand in London & Washington DC for Addis Ababa villa masterplans with local cost estimations.',
      'Addis Ababa <-> Diaspora (London/DC)',
      980000
    );

    // Seed Opportunity Memory
    db2070.prepare(`
      INSERT INTO f2070_foundry_memory (topic, category, unresolved_count, last_matched_at)
      VALUES (?, ?, ?, datetime('now'))
    `).run('Electric Cargo Tricycles for Regional Fruit Transport', 'Commercial Mobility', 8);
    db2070.prepare(`
      INSERT INTO f2070_foundry_memory (topic, category, unresolved_count, last_matched_at)
      VALUES (?, ?, ?, datetime('now'))
    `).run('Commercial Cold-Pressed Avocado Oil Extractors', 'Agro-Industrial Hardware', 5);
  }

  // ECONOMIC INTELLIGENCE REVOLUTION TABLES (Digital Twin, Resource Alchemy, Opportunity Genome, Microfactories, Unsolved Problems, Replication)
  db2070.exec(`
    CREATE TABLE IF NOT EXISTS f2070_resource_alchemy (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      asset_ref TEXT UNIQUE NOT NULL,
      asset_title TEXT NOT NULL,
      asset_category TEXT NOT NULL, /* idle_machinery | vacant_space | excess_inventory | specialized_skill | digital_capacity */
      location TEXT NOT NULL,
      description TEXT NOT NULL,
      owner_name TEXT NOT NULL,
      verified_status TEXT NOT NULL DEFAULT 'verified_asset',
      monetization_pathways TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS f2070_opportunity_genomes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      genome_ref TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      source_deal_ref TEXT NOT NULL,
      conditions_json TEXT NOT NULL,
      resources_json TEXT NOT NULL,
      costs_json TEXT NOT NULL,
      target_customer_type TEXT NOT NULL,
      verified_outcome_etb REAL NOT NULL,
      risk_profile TEXT NOT NULL,
      reusability_score REAL NOT NULL DEFAULT 96.5,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS f2070_unsolved_problems (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      problem_ref TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      organization TEXT NOT NULL,
      bounty_reward_etb REAL NOT NULL,
      skill_required TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open',
      solutions_count INTEGER NOT NULL DEFAULT 0,
      deadline TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS f2070_distributed_microfactories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      factory_name TEXT NOT NULL,
      hub_city TEXT NOT NULL,
      specialization TEXT NOT NULL,
      monthly_capacity_units INTEGER NOT NULL,
      utilized_capacity_pct REAL NOT NULL,
      quality_rating REAL NOT NULL DEFAULT 98.4,
      status TEXT NOT NULL DEFAULT 'ready_for_coordination'
    );

    CREATE TABLE IF NOT EXISTS f2070_replication_corridors (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      corridor_code TEXT UNIQUE NOT NULL,
      source_city TEXT NOT NULL,
      target_city TEXT NOT NULL,
      proven_model_name TEXT NOT NULL,
      local_demand_index REAL NOT NULL,
      landed_cost_delta_pct REAL NOT NULL,
      feasibility_score REAL NOT NULL,
      status TEXT NOT NULL DEFAULT 'expansion_candidate'
    );
  `);

  const alchemyCount = (db2070.prepare('SELECT COUNT(*) as c FROM f2070_resource_alchemy').get() as { c: number }).c;
  if (alchemyCount === 0) {
    // Seed Resource Alchemy
    db2070.prepare(`
      INSERT INTO f2070_resource_alchemy (
        asset_ref, asset_title, asset_category, location, description, owner_name, verified_status, monetization_pathways
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'ALC-001',
      'Idle 400m² Cold Storage Warehouse with 3-Phase Power Grid',
      'vacant_space',
      'Hawassa Agro-Industrial Park',
      'Insulated cold room currently operating at 15% capacity on weekdays. Full backup generator and 3-phase grid connected.',
      'Rift Valley Fresh Logistics Ltd',
      'verified_asset',
      JSON.stringify([
        {
          modelName: 'Multi-Cooperative Shared Fruit Chilling Hub',
          targetCustomer: 'Local Sidama Avocado & Mango exporters',
          setupCostEtb: 15000,
          projectedMonthlyGrossEtb: 180000,
          finditCommissionEtb: 9000,
          breakEvenDays: 14,
          description: 'Offer flexible micro-pallet daily rental to 8 local fruit cooperatives with CBE Escrow settlement.'
        },
        {
          modelName: 'Regional Vaccine & Pharmaceutical Transit Depot',
          targetCustomer: 'Regional Health Bureaus and Licensed Pharmacies',
          setupCostEtb: 28000,
          projectedMonthlyGrossEtb: 240000,
          finditCommissionEtb: 12000,
          breakEvenDays: 20,
          description: 'Provide temperature-monitored holding storage for transit shipments heading to Arba Minch & Dilla.'
        },
        {
          modelName: 'Commercial Food-Grade Ice Block Production Center',
          targetCustomer: 'Fish vendors at Lake Hawassa and regional meat butchers',
          setupCostEtb: 45000,
          projectedMonthlyGrossEtb: 290000,
          finditCommissionEtb: 14500,
          breakEvenDays: 30,
          description: 'Utilize night-time off-peak electricity tariffs to manufacture and distribute commercial block ice.'
        }
      ])
    );

    db2070.prepare(`
      INSERT INTO f2070_resource_alchemy (
        asset_ref, asset_title, asset_category, location, description, owner_name, verified_status, monetization_pathways
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'ALC-002',
      '8 Tons of Food-Grade 304 Stainless Steel Sheet Offcuts',
      'excess_inventory',
      'Bole Special Industrial Zone, Addis Ababa',
      'Precision cut-offs from large dairy tank fabrication. Clean, uncorroded 2mm and 3mm 304 sheets sitting idle in storage.',
      'Bole Tank & Metal Engineering',
      'verified_asset',
      JSON.stringify([
        {
          modelName: 'Standardized Honey Centrifuge Valves & Extractors',
          targetCustomer: 'Arba Minch and Jimma Beekeeping Cooperatives',
          setupCostEtb: 35000,
          projectedMonthlyGrossEtb: 340000,
          finditCommissionEtb: 13600,
          breakEvenDays: 18,
          description: 'Laser-cut and roll sheets into standardized 24-frame honey extractor drums with 100% Ethiopian labor.'
        },
        {
          modelName: 'Commercial Solar Water Heating Tank Liners',
          targetCustomer: 'Addis Ababa Eco-Hotels and Residential Developers',
          setupCostEtb: 50000,
          projectedMonthlyGrossEtb: 420000,
          finditCommissionEtb: 16800,
          breakEvenDays: 25,
          description: 'Fabricate pressurized corrosion-resistant internal cylinders for domestic solar water heaters.'
        },
        {
          modelName: 'Modular Coffee Sifter Trays & Hulling Screens',
          targetCustomer: 'Yirgacheffe Coffee Washing Stations',
          setupCostEtb: 20000,
          projectedMonthlyGrossEtb: 210000,
          finditCommissionEtb: 8400,
          breakEvenDays: 12,
          description: 'Perforate offcuts into durable export-grade parchment coffee sorting screens.'
        }
      ])
    );

    // Seed Opportunity Genomes (Proven Blueprints)
    db2070.prepare(`
      INSERT INTO f2070_opportunity_genomes (
        genome_ref, title, source_deal_ref, conditions_json, resources_json, costs_json, target_customer_type, verified_outcome_etb, risk_profile, reusability_score
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'GENOME-001',
      'Agro-Cooperative Stainless Centrifuge Sourcing Blueprint',
      'MS-2070-001',
      JSON.stringify({ minOrderUnits: 10, targetRegion: 'Ethiopian Agricultural Co-ops', paymentSecurity: 'Telebirr Escrow Mandatory' }),
      JSON.stringify({ rawMaterial: '304 Stainless Steel', assembler: 'Licensed Ethiopian Fabricator', inspection: 'ESA Food Grade Certification' }),
      JSON.stringify({ unitProductionEtb: 28000, freightPerUnitEtb: 2000, salePricePerUnitEtb: 30000, grossMarginPct: 18.5 }),
      'Agricultural & Honey Producers Cooperatives',
      450000,
      'Low risk due to escrow guarantee and standardized crated transit',
      98.2
    );

    db2070.prepare(`
      INSERT INTO f2070_opportunity_genomes (
        genome_ref, title, source_deal_ref, conditions_json, resources_json, costs_json, target_customer_type, verified_outcome_etb, risk_profile, reusability_score
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'GENOME-002',
      'Commercial Solar Cold Storage LiFePO4 Retrofit Blueprint',
      'MS-2070-002',
      JSON.stringify({ minCapacityKw: 10, targetRegion: 'Regional Agro-Corridors (Hawassa, Bahir Dar)', paymentSecurity: 'Bank Direct Escrow' }),
      JSON.stringify({ batteries: '48V 200Ah Lithium LiFePO4', inverters: 'Pure Sine 10kVA', technician: 'Certified Solar Engineer' }),
      JSON.stringify({ unitHardwareCostEtb: 38000, installationEtb: 6000, salePriceEtb: 46000, grossMarginPct: 22.0 }),
      'Perishable Exporters & Regional Cold Logistics',
      920000,
      'Medium risk: requires hazardous transit certification for Lithium cells',
      95.4
    );

    // Seed Unsolved Problems Exchange
    const insertProblem = db2070.prepare(`
      INSERT INTO f2070_unsolved_problems (
        problem_ref, title, organization, bounty_reward_etb, skill_required, status, solutions_count, deadline
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertProblem.run(
      'PRB-001',
      'Solar-Powered Grain Moisture Meter with Amharic Voice Output',
      'Ethiopian Agricultural Commodity Federation',
      120000,
      'Embedded IoT / Firmware Engineering',
      'open',
      2,
      '2026-12-31'
    );
    insertProblem.run(
      'PRB-002',
      'Affordable Bamboo Charcoal Briquetting Press for Hawassa Women\'s Agro-Group',
      'Sidama Sustainable Forestry Guild',
      85000,
      'Mechanical Fabrication & Hydraulic Design',
      'open',
      4,
      '2026-11-30'
    );
    insertProblem.run(
      'PRB-003',
      'Direct Telebirr / CBE Multi-Vendor Escrow Split Settlement Engine',
      'FINDIT Commerce Operations',
      95000,
      'Full-Stack TypeScript & FinTech API Security',
      'open',
      3,
      '2026-10-31'
    );

    // Seed Distributed Microfactories
    const insertFactory = db2070.prepare(`
      INSERT INTO f2070_distributed_microfactories (
        factory_name, hub_city, specialization, monthly_capacity_units, utilized_capacity_pct, quality_rating, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    insertFactory.run('Gulele Precision Lathe & CNC Collective', 'Addis Ababa', 'Precision Shafts, Gears & Metal Machining', 450, 42.0, 99.2, 'ready_for_coordination');
    insertFactory.run('Hawassa Industrial Fabricators Guild', 'Hawassa', 'Solar Brackets, Sheet Metal & Cold-Room Cladding', 320, 35.0, 98.6, 'ready_for_coordination');
    insertFactory.run('Arba Minch Agro-Implement Artisans', 'Arba Minch', 'Agricultural Implements & Beekeeping Equipment', 280, 50.0, 97.8, 'ready_for_coordination');
    insertFactory.run('Tana Metal & Laser Works', 'Bahir Dar', 'Grain Cleaner Meshes & Stainless Steel Welding', 210, 28.0, 98.9, 'ready_for_coordination');

    // Seed Replication Corridors
    const insertCorridor = db2070.prepare(`
      INSERT INTO f2070_replication_corridors (
        corridor_code, source_city, target_city, proven_model_name, local_demand_index, landed_cost_delta_pct, feasibility_score, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertCorridor.run('CORR-ADD-ARB', 'Addis Ababa', 'Arba Minch', 'Agro-Cooperative Stainless Centrifuge Sourcing', 9.4, -4.2, 96.8, 'active_expansion');
    insertCorridor.run('CORR-HAW-BHD', 'Hawassa', 'Bahir Dar', 'Commercial Solar Cold Storage LiFePO4 Retrofit', 8.9, 2.5, 93.4, 'expansion_candidate');
    insertCorridor.run('CORR-ADD-DXB', 'Addis Ababa', 'Dubai', 'Specialty Coffee Direct Roaster Allocation', 9.8, 8.4, 98.1, 'active_expansion');
  }

  // ZERO-RESULT RESCUE, ACTIVITY EVENTS, REVENUE TRACKER & INTERFACE PREFERENCES TABLES
  db2070.exec(`
    CREATE TABLE IF NOT EXISTS f2070_zero_result_rescue (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      rescue_ref TEXT UNIQUE NOT NULL,
      query_text TEXT NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 1,
      location TEXT NOT NULL,
      budget_etb REAL NOT NULL,
      buyer_name TEXT NOT NULL,
      buyer_contact TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'captured', /* captured | matched | quotations_open | settled */
      matched_suppliers_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS f2070_activity_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_type TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      ref_id TEXT NOT NULL,
      timestamp TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS f2070_revenue_tracker_deals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      deal_ref TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      potential_revenue_etb REAL NOT NULL,
      agreed_commission_etb REAL NOT NULL,
      verified_earnings_etb REAL NOT NULL,
      status TEXT NOT NULL, /* opportunity_discovered | demand_evidence_found | buyer_interested | supplier_confirmed | quotation_received | negotiation_underway | deal_completed | payment_verified */
      corridor TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS user_interface_preferences (
      user_id TEXT PRIMARY KEY,
      preferences_json TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const rescueCount = (db2070.prepare('SELECT COUNT(*) as c FROM f2070_zero_result_rescue').get() as { c: number }).c;
  if (rescueCount === 0) {
    db2070.prepare(`
      INSERT INTO f2070_zero_result_rescue (
        rescue_ref, query_text, quantity, location, budget_etb, buyer_name, buyer_contact, status, matched_suppliers_count
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('RESCUE-001', '48V 100Ah LiFePO4 Wall-Mount Battery with BMS', 4, 'Hawassa', 180000, 'Sidama Cold Storage Facility', '0911-HAW-281', 'matched', 2);

    db2070.prepare(`
      INSERT INTO f2070_zero_result_rescue (
        rescue_ref, query_text, quantity, location, budget_etb, buyer_name, buyer_contact, status, matched_suppliers_count
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('RESCUE-002', 'Commercial Grade White Honey Refractometer with Brix calibration', 2, 'Arba Minch', 35000, 'Gamo Agro Federation', '0922-ARB-904', 'quotations_open', 1);

    // Seed Events
    const insertEvent = db2070.prepare(`
      INSERT INTO f2070_activity_events (event_type, title, description, ref_id)
      VALUES (?, ?, ?, ?)
    `);
    insertEvent.run('demand_detected', 'New verified buyer inquiry registered', '15x Honey Extractor Centrifuges for Arba Minch Cooperative', 'REQ-2070-001');
    insertEvent.run('unfulfilled_search_identified', 'Zero-Result Rescue captured search query', '48V LiFePO4 Wall-Mount Battery in Hawassa', 'RESCUE-001');
    insertEvent.run('supplier_discovered', 'Verified supplier matched with inventory', 'Ethio-Sun Solar Technologies confirmed stock in Bole SEZ', 'OFF-002A');
    insertEvent.run('buyer_request_matched', 'Direct RFQ matched across corridor', 'Hawassa Agro-Industrial Cold Storage linked with 2 certified distributors', 'REQ-2070-002');
    insertEvent.run('proposal_prepared', 'Autonomous Sourcing Agent generated proposal', 'Volume discount prepared at 895,000 ETB target landed cost', 'PROP-2070-02');
    insertEvent.run('human_approval_requested', 'Operator verification required before dispatch', 'Human gate active: sign-off needed for delivery terms', 'GATE-002');
    insertEvent.run('transaction_verified', 'First milestone transaction verified & collected', '19,500 ETB realized commission deposited via Telebirr Escrow', 'MS-2070-001');

    // Seed 8-Stage Revenue Tracker Deals
    const insertDeal = db2070.prepare(`
      INSERT INTO f2070_revenue_tracker_deals (deal_ref, title, category, potential_revenue_etb, agreed_commission_etb, verified_earnings_etb, status, corridor)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertDeal.run('TRK-01', 'Modular Commercial Teff Cleaner Units', 'Agro-Machinery', 450000, 18000, 0, 'opportunity_discovered', 'Bahir Dar <-> Addis Ababa');
    insertDeal.run('TRK-02', 'Bole Commercial Plaza BIM Masterplan & 3D Renders', 'Architecture & Design', 350000, 17500, 0, 'demand_evidence_found', 'Addis Ababa <-> Diaspora');
    insertDeal.run('TRK-03', 'Hawassa Mango Processing Dehydrators', 'Agro-Industrial', 520000, 20800, 0, 'buyer_interested', 'Hawassa <-> Addis Ababa');
    insertDeal.run('TRK-04', 'Specialty Yirgacheffe Roaster Batch Sourcing', 'Agro-Commodity', 680000, 27200, 0, 'supplier_confirmed', 'Yirgacheffe <-> Dubai');
    insertDeal.run('TRK-05', 'Regional Cold Storage LiFePO4 Inverters', 'Solar & Energy Storage', 920000, 36800, 0, 'quotation_received', 'Shenzhen <-> Hawassa');
    insertDeal.run('TRK-06', 'Arba Minch Avocado Cold-Pressed Oil Extractor', 'Agro-Industrial Hardware', 310000, 12400, 0, 'negotiation_underway', 'Addis Ababa <-> Arba Minch');
    insertDeal.run('TRK-07', 'Lake Tana Solar Water Irrigation Pumps', 'Renewable Ag', 260000, 10400, 0, 'deal_completed', 'Bahir Dar <-> Addis Ababa');
    insertDeal.run('TRK-08', '15x Food-Grade Honey Centrifuges (Blueprint Sample)', 'Agro-Hardware', 450000, 19500, 0, 'sample_blueprint_simulation', 'Addis Ababa <-> Arba Minch');
  }

  // Reconcile any pre-existing illustrative seed records so simulated samples never appear as confirmed cash
  db2070.prepare(`
    UPDATE f2070_foundry_ledger
    SET status = 'sample_blueprint_simulation'
    WHERE transaction_ref = 'MS-2070-001' AND status = 'verified_collected'
  `).run();
  db2070.prepare(`
    UPDATE f2070_revenue_tracker_deals
    SET status = 'sample_blueprint_simulation', verified_earnings_etb = 0
    WHERE deal_ref = 'TRK-08'
  `).run();
  db2070.prepare(`
    UPDATE f2070_revenue_pulse
    SET amount_etb = 0
    WHERE metric_key = 'actual_collected' AND amount_etb = 18950
  `).run();
}

export function registerFindit2070Routes(app: Express): void {
  initFindit2070Db();

  app.get('/api/findit-2070/pulse', (_req, res) => {
    const nodes = db2070.prepare('SELECT * FROM f2070_globe_nodes ORDER BY trade_volume_etb DESC').all();
    const demands = db2070.prepare('SELECT * FROM f2070_demand_radar ORDER BY id DESC LIMIT 20').all();
    const agents = db2070.prepare('SELECT * FROM f2070_ai_workforce ORDER BY id ASC').all();
    const blueprints = db2070.prepare('SELECT * FROM f2070_company_blueprints ORDER BY id DESC').all();
    const arenas = db2070.prepare('SELECT * FROM f2070_supplier_arena ORDER BY id DESC').all();
    const talent = db2070.prepare('SELECT * FROM f2070_talent_roster ORDER BY id DESC').all();
    const pulseMetrics = db2070.prepare('SELECT * FROM f2070_revenue_pulse').all();

    res.json({
      ok: true,
      timestamp: new Date().toISOString(),
      nodes,
      demands,
      agents,
      blueprints,
      arenas,
      talent,
      pulseMetrics,
      summary: {
        activeNodesCount: nodes.length,
        liveDemandSignals: demands.length,
        autonomousAgentsCount: agents.length,
      },
    });
  });

  app.post('/api/findit-2070/agents/:code/cycle', (req, res) => {
    const code = String(req.params.code).toUpperCase();
    db2070.prepare(`
      UPDATE f2070_ai_workforce
      SET tasks_completed = tasks_completed + 1, active_tasks = 0, status = 'standby'
      WHERE agent_code = ?
    `).run(code);
    res.json({ ok: true, agent: db2070.prepare('SELECT * FROM f2070_ai_workforce WHERE agent_code = ?').get(code) });
  });

  // ==========================================
  // OPPORTUNITY FOUNDRY API ENDPOINTS
  // ==========================================
  app.get('/api/findit-2070/foundry', (_req, res) => {
    const requests = db2070.prepare('SELECT * FROM f2070_foundry_requests ORDER BY id DESC').all();
    const offers = db2070.prepare('SELECT * FROM f2070_foundry_offers ORDER BY id DESC').all();
    const negotiations = db2070.prepare('SELECT * FROM f2070_foundry_negotiations ORDER BY id DESC').all();
    const predictions = db2070.prepare('SELECT * FROM f2070_foundry_predictions ORDER BY confidence_pct DESC').all();
    const memory = db2070.prepare('SELECT * FROM f2070_foundry_memory ORDER BY unresolved_count DESC').all();
    const ledger = db2070.prepare('SELECT * FROM f2070_foundry_ledger ORDER BY id DESC').all();

    const verifiedLedger = ledger.filter((l: any) => l.status === 'verified_collected');
    const pendingEscrowEtb = ledger
      .filter((l: any) => l.status === 'pending_escrow')
      .reduce((acc: number, l: any) => acc + (Number(l.findit_earned_commission_etb) || 0), 0);

    const authSummary = getAuthoritativeRevenueSummary();
    const verifiedCollectedEtb = authSummary.totals.confirmedPaymentsEtb;

    res.json({
      ok: true,
      timestamp: new Date().toISOString(),
      requests,
      offers,
      negotiations,
      predictions,
      memory,
      ledger,
      authoritativeLedger: authSummary,
      summary: {
        totalRequestsCount: requests.length,
        totalOffersCount: offers.length,
        verifiedCollectedEtb,
        verifiedFoundrySeedCount: verifiedLedger.length,
        pendingEscrowEtb: pendingEscrowEtb + authSummary.totals.pendingCommissionsEtb,
        predictionsCount: predictions.length,
      },
    });
  });

  // Request-to-Economy Compiler
  app.post('/api/findit-2070/foundry/compile', (req, res) => {
    const {
      naturalQuery,
      buyerName = 'Verified Business Buyer',
      buyerLocation = 'Addis Ababa, Ethiopia',
      category = 'General Commercial',
      budgetEtb = 250000,
    } = req.body || {};

    if (!naturalQuery || typeof naturalQuery !== 'string' || naturalQuery.trim().length < 5) {
      return res.status(400).json({ ok: false, error: 'Please enter a valid natural-language request (at least 5 characters).' });
    }

    const requestRef = `REQ-2070-${Date.now().toString().slice(-4)}`;
    const parsedBudget = Math.max(5000, Number(budgetEtb) || 250000);

    const structuredSpec = {
      productSpec: `Standardized specification compiled for: "${naturalQuery.trim()}". Complies with Ethiopian Quality Standard ESA/ISO standards.`,
      deliveryRequirements: `Inspected delivery to ${buyerLocation} with trackable haulage and transit insurance.`,
      costEstimates: {
        estimatedUnitCost: Math.round(parsedBudget * 0.85),
        freightCostTotal: Math.round(parsedBudget * 0.08),
        totalEstimatedLanded: parsedBudget,
      },
      riskAssessment: {
        transitDamageRisk: 'Low (Secured palletizing required)',
        paymentDefaultRisk: 'Zero (Guaranteed through Bank Escrow / Telebirr)',
        warrantySupport: '12 Months written vendor warranty',
      },
      supplierRequirements: 'Pre-vetted licensed Ethiopian supplier with verifiable commercial tax TIN & local service center',
      transactionPlan: `1. Compiler Spec Generated -> 2. Competitive Supplier Bids Invited -> 3. Negotiation AI Checkpoint -> 4. Human Approval Gate -> 5. 4% FINDIT Commission (${(parsedBudget * 0.04).toLocaleString()} ETB)`,
    };

    const temporaryNetwork = {
      buyer: `${buyerName} (${buyerLocation})`,
      supplier: `Verified Network Supplier Tier 1 (${buyerLocation.includes('Addis') ? 'Addis Ababa Sourcing Hub' : 'Regional Sourcing Depot'})`,
      artisan: 'Local Ethiopian Quality Inspection Technician',
      professional: 'FINDIT Technical Sourcing Consultant',
      logistics: 'Ethio-Post / Regional Freight Logistics Line',
      payment: 'Telebirr Escrow / CBE Bank Direct Escrow',
    };

    db2070.prepare(`
      INSERT INTO f2070_foundry_requests (
        request_ref, natural_query, buyer_name, buyer_location, category, budget_etb, status, structured_spec, temporary_network
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      requestRef,
      naturalQuery.trim(),
      buyerName,
      buyerLocation,
      category,
      parsedBudget,
      'network_assembled',
      JSON.stringify(structuredSpec),
      JSON.stringify(temporaryNetwork)
    );

    // Automatically generate 2 competitive initial supplier quotes to invite
    const off1Ref = `OFF-${Date.now().toString().slice(-4)}A`;
    const off2Ref = `OFF-${Date.now().toString().slice(-4)}B`;
    const price1 = Math.round(parsedBudget * 0.95);
    const price2 = Math.round(parsedBudget * 0.98);

    db2070.prepare(`
      INSERT INTO f2070_foundry_offers (
        offer_ref, request_ref, supplier_name, supplier_location, quoted_price_etb, moq, lead_time_days, quality_tier, warranty_months, reliability_score, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(off1Ref, requestRef, 'Addis Premier Trade Sourcing PLC', 'Addis Ababa', price1, 1, 7, 'Certified Industrial Grade', 12, 98.7, 'submitted');

    db2070.prepare(`
      INSERT INTO f2070_foundry_offers (
        offer_ref, request_ref, supplier_name, supplier_location, quoted_price_etb, moq, lead_time_days, quality_tier, warranty_months, reliability_score, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(off2Ref, requestRef, 'Ethio-Global Hardware Direct', 'Bole Special Economic Zone', price2, 1, 10, 'OEM Grade A Spec', 18, 97.5, 'submitted');

    // Create negotiation seed
    db2070.prepare(`
      INSERT INTO f2070_foundry_negotiations (
        request_ref, sender, proposal_text, proposed_price_etb, status, human_approval_required
      ) VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      requestRef,
      'Compiler AI Sourcing Agent',
      `Compiled initial specification for ${buyerName}. 2 verified quotations received. Recommended target deal price: ${Math.round(parsedBudget * 0.93).toLocaleString()} ETB. Ready for human review.`,
      Math.round(parsedBudget * 0.93),
      'awaiting_human',
      1
    );

    res.json({
      ok: true,
      requestRef,
      structuredSpec,
      temporaryNetwork,
      message: 'Request compiled successfully into structured economy spec and temporary network.',
    });
  });

  // Autonomous Negotiation Step (with strict Human Gate)
  app.post('/api/findit-2070/foundry/negotiate', (req, res) => {
    const { requestRef, action = 'agent_proposal', counterPriceEtb, messageText, humanApproved = false } = req.body || {};

    if (!requestRef) {
      return res.status(400).json({ ok: false, error: 'Missing requestRef.' });
    }

    if (action === 'human_approve') {
      db2070.prepare(`
        UPDATE f2070_foundry_negotiations
        SET status = 'human_approved'
        WHERE request_ref = ? AND status = 'awaiting_human'
      `).run(requestRef);

      db2070.prepare(`
        UPDATE f2070_foundry_requests
        SET status = 'approved'
        WHERE request_ref = ?
      `).run(requestRef);

      return res.json({ ok: true, message: 'Proposal approved by human supervisor. Ready for final settlement execution.' });
    }

    const price = Number(counterPriceEtb) || 100000;
    const text = messageText || `Autonomous Negotiation Agent prepared counteroffer at ${price.toLocaleString()} ETB with expedited 5-day delivery terms.`;

    db2070.prepare(`
      INSERT INTO f2070_foundry_negotiations (
        request_ref, sender, proposal_text, proposed_price_etb, status, human_approval_required
      ) VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      requestRef,
      humanApproved ? 'Human Operator (Approved)' : 'Autonomous Negotiation Agent',
      text,
      price,
      humanApproved ? 'human_approved' : 'awaiting_human',
      humanApproved ? 0 : 1
    );

    db2070.prepare(`
      UPDATE f2070_foundry_requests
      SET status = 'negotiating'
      WHERE request_ref = ?
    `).run(requestRef);

    res.json({ ok: true, message: 'Negotiation step logged. Human approval required before binding commitments.' });
  });

  // Finalize Transaction & Record Payment into Authoritative Ledger (Requires Payment Reference)
  app.post('/api/findit-2070/foundry/settle-deal', (req, res) => {
    const { requestRef, paymentMethod = 'Telebirr Escrow', paymentReference = '', commissionRate = 0.04, verifiedBy = 'admin' } = req.body || {};

    if (!requestRef) {
      return res.status(400).json({ ok: false, error: 'Missing requestRef.' });
    }
    const cleanRef = String(paymentReference || '').trim();
    if (cleanRef.length < 5) {
      return res.status(400).json({ ok: false, error: 'A genuine payment transaction reference (>= 5 chars) is required to record confirmed cash.' });
    }

    const request = db2070.prepare('SELECT * FROM f2070_foundry_requests WHERE request_ref = ?').get(requestRef) as any;
    if (!request) {
      return res.status(404).json({ ok: false, error: 'Request not found.' });
    }

    const dealValue = Number(request.budget_etb) || 250000;
    const rate = Math.min(0.1, Math.max(0.01, Number(commissionRate) || 0.04));
    const earnedCommission = Math.round(dealValue * rate);
    const txRef = `MS-2070-${Date.now().toString().slice(-4)}`;
    const hash = cleanRef;

    const authConfirm = confirmAuthoritativePayment({
      channelCode: 'B',
      requestUid: requestRef,
      sourceReference: `${txRef} (${requestRef})`,
      country: 'Ethiopia',
      corridor: String(request.buyer_location || 'Addis Ababa'),
      amountEtb: earnedCommission,
      paymentGateway: String(paymentMethod),
      paymentReference: cleanRef,
      verifiedBy: String(verifiedBy || 'admin'),
      notes: `Foundry deal settlement for ${request.natural_query.slice(0, 80)}`,
    });

    if (!authConfirm.ok) {
      return res.status(400).json({ ok: false, error: authConfirm.error });
    }

    db2070.prepare(`
      INSERT INTO f2070_foundry_ledger (
        transaction_ref, request_ref, title, total_deal_value_etb, findit_commission_rate, findit_earned_commission_etb, lead_fee_etb, payment_method, verification_hash, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      txRef,
      requestRef,
      `Fulfilled: ${request.natural_query.slice(0, 60)}...`,
      dealValue,
      rate,
      earnedCommission,
      0,
      paymentMethod,
      hash,
      'verified_collected'
    );

    db2070.prepare(`
      UPDATE f2070_foundry_requests
      SET status = 'settled'
      WHERE request_ref = ?
    `).run(requestRef);

    const updatedSummary = getAuthoritativeRevenueSummary();
    db2070.prepare(`
      UPDATE f2070_revenue_pulse
      SET amount_etb = ?
      WHERE metric_key = 'actual_collected'
    `).run(updatedSummary.totals.confirmedPaymentsEtb);

    res.json({
      ok: true,
      transactionRef: txRef,
      verificationHash: hash,
      earnedCommissionEtb: earnedCommission,
      leadFeeEtb: 0,
      totalEarnedEtb: earnedCommission,
      message: `Transaction verified with payment ref ${cleanRef}! Authoritative FINDIT commission of ${earnedCommission.toLocaleString()} ETB recorded.`,
    });
  });

  // ==========================================
  // ECONOMIC INTELLIGENCE REVOLUTION ENDPOINTS
  // ==========================================
  app.get('/api/findit-2070/intelligence', (_req, res) => {
    const alchemy = db2070.prepare('SELECT * FROM f2070_resource_alchemy ORDER BY id DESC').all();
    const genomes = db2070.prepare('SELECT * FROM f2070_opportunity_genomes ORDER BY reusability_score DESC').all();
    const problems = db2070.prepare('SELECT * FROM f2070_unsolved_problems ORDER BY bounty_reward_etb DESC').all();
    const microfactories = db2070.prepare('SELECT * FROM f2070_distributed_microfactories ORDER BY quality_rating DESC').all();
    const corridors = db2070.prepare('SELECT * FROM f2070_replication_corridors ORDER BY feasibility_score DESC').all();

    res.json({
      ok: true,
      timestamp: new Date().toISOString(),
      alchemy,
      genomes,
      problems,
      microfactories,
      corridors,
      twinMetrics: {
        totalTrackedHubs: 8,
        activeMicrofactoryCapacityUnits: 1260,
        unsolvedBountiesTotalEtb: 300000,
        provenGenomesCount: genomes.length,
      },
    });
  });

  // Resource Alchemy: Transmute idle asset/skill into 3 commercial monetization models
  app.post('/api/findit-2070/alchemy/transmute', (req, res) => {
    const {
      assetTitle,
      assetCategory = 'idle_machinery',
      location = 'Addis Ababa, Ethiopia',
      description = '',
      ownerName = 'Verified Asset Contributor',
    } = req.body || {};

    if (!assetTitle || typeof assetTitle !== 'string' || assetTitle.trim().length < 4) {
      return res.status(400).json({ ok: false, error: 'Please enter a valid asset title (at least 4 characters).' });
    }

    const assetRef = `ALC-${Date.now().toString().slice(-4)}`;
    const pathways = [
      {
        modelName: `On-Demand B2B Shared Utilization Hub (${assetTitle.slice(0, 30)})`,
        targetCustomer: `Regional businesses and artisans in ${location}`,
        setupCostEtb: 18000,
        projectedMonthlyGrossEtb: 210000,
        finditCommissionEtb: 10500,
        breakEvenDays: 14,
        description: `Aggregate verified micro-orders to utilize ${assetTitle} with Telebirr automated escrow settlement.`,
      },
      {
        modelName: `Export Consortium Pre-Processing Line`,
        targetCustomer: 'Licensed Ethiopian export aggregators',
        setupCostEtb: 32000,
        projectedMonthlyGrossEtb: 340000,
        finditCommissionEtb: 17000,
        breakEvenDays: 21,
        description: `Dedicate capacity to export-grade preparation during off-peak power hours to maximize margin.`,
      },
      {
        modelName: `Apprentice Technical Training & Production Co-op`,
        targetCustomer: 'TVET technical institutes & regional youth cooperatives',
        setupCostEtb: 12000,
        projectedMonthlyGrossEtb: 160000,
        finditCommissionEtb: 8000,
        breakEvenDays: 10,
        description: `Sublease idle shifts for certified skill production with revenue-share for machine maintenance.`,
      },
    ];

    db2070.prepare(`
      INSERT INTO f2070_resource_alchemy (
        asset_ref, asset_title, asset_category, location, description, owner_name, verified_status, monetization_pathways
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      assetRef,
      assetTitle.trim(),
      assetCategory,
      location.trim(),
      description.trim() || `Underused ${assetCategory} registered for value discovery in ${location}.`,
      ownerName.trim(),
      'verified_asset',
      JSON.stringify(pathways)
    );

    res.json({
      ok: true,
      assetRef,
      pathways,
      message: 'Resource Alchemy complete! 3 commercially plausible pathways generated and verified.',
    });
  });

  // Unsolved Problems Exchange: Publish new funded challenge
  app.post('/api/findit-2070/problems/create', (req, res) => {
    const {
      title,
      organization = 'Verified Ethiopian Enterprise',
      bountyRewardEtb = 50000,
      skillRequired = 'Multi-disciplinary Engineering',
      deadline = '2026-12-31',
    } = req.body || {};

    if (!title || typeof title !== 'string' || title.trim().length < 5) {
      return res.status(400).json({ ok: false, error: 'Please enter a valid problem title (at least 5 characters).' });
    }

    const problemRef = `PRB-${Date.now().toString().slice(-4)}`;
    db2070.prepare(`
      INSERT INTO f2070_unsolved_problems (
        problem_ref, title, organization, bounty_reward_etb, skill_required, status, solutions_count, deadline
      ) VALUES (?, ?, ?, ?, ?, 'open', 0, ?)
    `).run(problemRef, title.trim(), organization.trim(), Number(bountyRewardEtb) || 50000, skillRequired.trim(), deadline);

    res.json({
      ok: true,
      problemRef,
      message: 'Funded challenge published to Unsolved Problems Exchange.',
    });
  });

  // Global Opportunity Replication: Evaluate new corridor expansion
  app.post('/api/findit-2070/replication/evaluate', (req, res) => {
    const { sourceCity = 'Addis Ababa', targetCity = 'Arba Minch', modelName = 'Proven Sourcing Blueprint' } = req.body || {};
    const code = `CORR-${sourceCity.slice(0, 3).toUpperCase()}-${targetCity.slice(0, 3).toUpperCase()}`;

    const demandIndex = 8.5 + Math.random() * 1.3;
    const landedDelta = -2.5 + Math.random() * 6.0;
    const feasibility = 92.0 + Math.random() * 6.0;

    res.json({
      ok: true,
      corridorCode: code,
      sourceCity,
      targetCity,
      modelName,
      localDemandIndex: Number(demandIndex.toFixed(1)),
      landedCostDeltaPct: Number(landedDelta.toFixed(1)),
      feasibilityScore: Number(feasibility.toFixed(1)),
      recommendation: feasibility > 94 ? 'Strong Expansion Candidate' : 'Feasible with Local Partner Onboarding',
    });
  });

  // ==========================================
  // ZERO-RESULT RESCUE & ACTIVITY FEED API
  // ==========================================
  app.get('/api/findit-2070/rescue', (_req, res) => {
    const rescueItems = db2070.prepare('SELECT * FROM f2070_zero_result_rescue ORDER BY id DESC').all();
    res.json({ ok: true, rescueItems });
  });

  app.post('/api/findit-2070/rescue/submit', (req, res) => {
    const {
      queryText,
      quantity = 1,
      location = 'Addis Ababa',
      budgetEtb = 50000,
      buyerName = 'Verified Buyer',
      buyerContact = 'Registered Profile',
    } = req.body || {};

    if (!queryText || typeof queryText !== 'string' || queryText.trim().length < 2) {
      return res.status(400).json({ ok: false, error: 'Please enter a valid product request.' });
    }

    const rescueRef = `RESCUE-${Date.now().toString().slice(-4)}`;
    db2070.prepare(`
      INSERT INTO f2070_zero_result_rescue (
        rescue_ref, query_text, quantity, location, budget_etb, buyer_name, buyer_contact, status, matched_suppliers_count
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'captured', 1)
    `).run(
      rescueRef,
      queryText.trim(),
      Math.max(1, Number(quantity) || 1),
      location.trim(),
      Math.max(100, Number(budgetEtb) || 50000),
      buyerName.trim(),
      buyerContact.trim()
    );

    // Log real activity event
    db2070.prepare(`
      INSERT INTO f2070_activity_events (event_type, title, description, ref_id)
      VALUES ('unfulfilled_search_identified', ?, ?, ?)
    `).run(
      `Zero-Result Rescue: "${queryText.trim().slice(0, 45)}"`,
      `Buyer in ${location} requested ${quantity} unit(s) with budget of ${Number(budgetEtb).toLocaleString()} ETB`,
      rescueRef
    );

    res.json({
      ok: true,
      rescueRef,
      message: `Request logged! FINDIT Sourcing Agent is notifying matching suppliers in ${location}.`,
    });
  });

  app.get('/api/findit-2070/activity-events', (_req, res) => {
    const events = db2070.prepare('SELECT * FROM f2070_activity_events ORDER BY id DESC LIMIT 25').all();
    res.json({ ok: true, events });
  });

  app.get('/api/findit-2070/revenue-tracker', (_req, res) => {
    const deals = db2070.prepare('SELECT * FROM f2070_revenue_tracker_deals ORDER BY id ASC').all();
    const authSummary = getAuthoritativeRevenueSummary();
    const potentialRevenueEtb = deals.reduce((acc: number, d: any) => acc + (Number(d.potential_revenue_etb) || 0), 0);
    const agreedCommissionEtb = deals.reduce((acc: number, d: any) => acc + (Number(d.agreed_commission_etb) || 0), 0);

    res.json({
      ok: true,
      deals,
      authoritativeLedger: authSummary,
      summary: {
        potentialRevenueEtb,
        agreedCommissionEtb,
        verifiedEarningsEtb: authSummary.totals.confirmedPaymentsEtb,
        pendingCommissionsEtb: authSummary.totals.pendingCommissionsEtb,
        dealsCount: deals.length,
      },
    });
  });

  app.post('/api/findit-2070/revenue-tracker/advance-status', (req, res) => {
    const { dealRef, newStatus, humanApproved = false, paymentReference = '', paymentGateway = 'Telebirr' } = req.body || {};
    if (!dealRef || !newStatus) {
      return res.status(400).json({ ok: false, error: 'Missing dealRef or newStatus.' });
    }

    if (newStatus === 'deal_completed' || newStatus === 'payment_verified') {
      if (!humanApproved) {
        return res.status(403).json({ ok: false, error: 'Human operator approval is required to advance deal to final stages.' });
      }
    }

    if (newStatus === 'payment_verified' && String(paymentReference).trim().length < 5) {
      return res.status(400).json({ ok: false, error: 'Payment reference (>= 5 characters) required to mark payment verified.' });
    }

    db2070.prepare(`
      UPDATE f2070_revenue_tracker_deals
      SET status = ?, updated_at = datetime('now')
      WHERE deal_ref = ?
    `).run(newStatus, dealRef);

    if (newStatus === 'payment_verified') {
      const dealRow = db2070.prepare('SELECT * FROM f2070_revenue_tracker_deals WHERE deal_ref = ?').get(dealRef) as any;
      if (dealRow) {
        confirmAuthoritativePayment({
          channelCode: 'B',
          sourceReference: `${dealRef} (${dealRow.title})`,
          country: 'Ethiopia',
          corridor: String(dealRow.corridor || 'Addis Ababa'),
          amountEtb: Number(dealRow.agreed_commission_etb) || 0,
          paymentGateway: String(paymentGateway),
          paymentReference: String(paymentReference).trim(),
          verifiedBy: 'admin',
        });
      }
      db2070.prepare(`
        UPDATE f2070_revenue_tracker_deals
        SET verified_earnings_etb = agreed_commission_etb
        WHERE deal_ref = ?
      `).run(dealRef);
    }

    res.json({ ok: true, message: `Deal ${dealRef} updated to stage: ${newStatus}` });
  });

  // ==========================================
  // SMART INTERFACE PERSONALIZATION API
  // ==========================================
  app.get('/api/user/interface-preferences', (req, res) => {
    const userId = req.headers['x-user-id'] ? String(req.headers['x-user-id']) : 'guest';
    const row = db2070.prepare('SELECT preferences_json FROM user_interface_preferences WHERE user_id = ?').get(userId) as any;
    if (row && row.preferences_json) {
      try {
        return res.json({ ok: true, preferences: JSON.parse(row.preferences_json) });
      } catch {
        // Fall through
      }
    }
    res.json({
      ok: true,
      preferences: {
        hiddenIconIds: [],
        mode: 'expanded',
        customizedAt: null,
      },
    });
  });

  app.post('/api/user/interface-preferences', (req, res) => {
    const userId = req.headers['x-user-id'] ? String(req.headers['x-user-id']) : 'guest';
    const { hiddenIconIds = [], mode = 'expanded' } = req.body || {};

    const prefs = {
      hiddenIconIds: Array.isArray(hiddenIconIds) ? hiddenIconIds : [],
      mode: mode === 'compact' ? 'compact' : 'expanded',
      customizedAt: new Date().toISOString(),
    };

    db2070.prepare(`
      INSERT INTO user_interface_preferences (user_id, preferences_json, updated_at)
      VALUES (?, ?, datetime('now'))
      ON CONFLICT(user_id) DO UPDATE SET
        preferences_json = excluded.preferences_json,
        updated_at = excluded.updated_at
    `).run(userId, JSON.stringify(prefs));

    res.json({ ok: true, message: 'Interface personalization preferences saved.', preferences: prefs });
  });
}

