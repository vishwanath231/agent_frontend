// GENERATED - do not edit by hand. Agent Flow fixtures for MOCK MODE and tests: the responses of
// GET /api/v1/flow/catalog and GET /api/v1/flow/execution captured from the real backend after the Chapter 13
// scenario test (tests/test_flow_catalog.py, _test database, LLM_MODE=mock, simulator mail). Run ids are renamed
// to the mock database's workflow ids. Contains no prompts, credentials or business amounts.
import type { FlowCatalog, FlowExecution } from "@/features/platform/agent-flow/api/flow-types";

export const FLOW_CATALOG: FlowCatalog = {
 "agents": [
  {
   "id": "AG-02",
   "name": "Sales & CRM",
   "label": "Sales assistant",
   "purpose": "Reads customer enquiries from the sales mailbox, identifies the customer and items, collects stock, lead time and price from the connected interfaces, drafts quotations for approval, sends approved quotations and drafts follow-ups.",
   "kind": "assistant",
   "stub": false,
   "capabilities": [
    "SALES.DRAFT_QUOTATION",
    "SALES.EXTRACT_ENQUIRY",
    "SALES.FOLLOWUP_DRAFT",
    "SALES.IDENTIFY_CUSTOMER",
    "SALES.LOST_ANALYSIS",
    "SALES.MONITOR_MAIL",
    "SALES.REPORT_PIPELINE",
    "SALES.SEND_FOLLOWUP",
    "SALES.SEND_QUOTATION",
    "SALES.SUBMIT_APPROVAL"
   ],
   "workflows": [
    "WF-01"
   ],
   "skills": [
    "SKL-PL-01",
    "SKL-PL-02",
    "SKL-SA-01",
    "SKL-SA-02",
    "SKL-SA-03",
    "SKL-SA-04",
    "SKL-SA-05",
    "SKL-SA-06",
    "SKL-SA-07",
    "SKL-SA-08"
   ],
   "tools": [
    "TL-PL-03",
    "TL-PL-04",
    "TL-SA-01",
    "TL-SA-02",
    "TL-SA-05",
    "TL-SA-06",
    "TL-SA-11"
   ],
   "triggers": [
    {
     "kind": "api",
     "ref": "POST /api/v1/sales/enquiries/{eid}/reextract",
     "label": "Person re-runs extraction",
     "agent": null
    },
    {
     "kind": "job",
     "ref": "JOB-02",
     "label": "JOB-02 follow-ups due",
     "agent": null
    },
    {
     "kind": "event",
     "ref": "mail.received",
     "label": "Email received",
     "agent": null
    },
    {
     "kind": "job",
     "ref": "JOB-06",
     "label": "JOB-06 daily pipeline",
     "agent": null
    }
   ],
   "data": [
    "governance",
    "identity",
    "integration",
    "master_data",
    "sales"
   ],
   "related_agents": [
    "AG-03",
    "AG-04",
    "AG-05",
    "AG-08"
   ]
  },
  {
   "id": "AG-04",
   "name": "Procurement & Supplier",
   "label": "Procurement assistant",
   "purpose": "Turns material shortages into purchase requisitions, drafts RFQs, reads and checks supplier quotations, compares eligible quotations, prepares supplier selection and purchase orders for approval, and tracks confirmations and delays.",
   "kind": "assistant",
   "stub": false,
   "capabilities": [
    "PRC.COMPARE",
    "PRC.DELAY_MANAGE",
    "PRC.DRAFT_PO",
    "PRC.DRAFT_RFQ",
    "PRC.EXTRACT_QUOTE",
    "PRC.HANDLE_PR",
    "PRC.MONITOR_MAIL",
    "PRC.REMIND_SUPPLIER",
    "PRC.REPORT_DAILY",
    "PRC.SEND_PO",
    "PRC.SEND_RFQ",
    "PRC.SEND_SUPPLIER_FOLLOWUP",
    "PRC.SUPPLIER_LOOKUP",
    "PRC.SUPPLY_OPTIONS",
    "PRC.TRACK_CONFIRM"
   ],
   "workflows": [
    "WF-02",
    "WF-04"
   ],
   "skills": [
    "SKL-PL-01",
    "SKL-PL-02",
    "SKL-PR-01",
    "SKL-PR-02",
    "SKL-PR-03",
    "SKL-PR-04",
    "SKL-PR-05",
    "SKL-PR-06",
    "SKL-PR-07",
    "SKL-PR-08"
   ],
   "tools": [
    "TL-PL-03",
    "TL-PL-04",
    "TL-PR-01",
    "TL-PR-02",
    "TL-PR-03",
    "TL-PR-09",
    "TL-PR-11",
    "TL-PR-14",
    "TL-SA-06"
   ],
   "triggers": [
    {
     "kind": "event",
     "ref": "shortage.identified",
     "label": "Material shortage identified",
     "agent": null
    },
    {
     "kind": "api",
     "ref": "POST /api/v1/procurement/requisitions",
     "label": "Person raises a requisition",
     "agent": null
    },
    {
     "kind": "event",
     "ref": "mail.received",
     "label": "Email received",
     "agent": null
    },
    {
     "kind": "job",
     "ref": "JOB-03",
     "label": "JOB-03 RFQ due watcher",
     "agent": null
    },
    {
     "kind": "job",
     "ref": "JOB-07",
     "label": "JOB-07 pending RFQ/PO report",
     "agent": null
    }
   ],
   "data": [
    "audit",
    "governance",
    "identity",
    "integration",
    "master_data",
    "procurement",
    "sales"
   ],
   "related_agents": [
    "AG-02",
    "AG-03"
   ]
  },
  {
   "id": "AG-03",
   "name": "Inventory (stub)",
   "label": "Inventory interface",
   "purpose": "Restricted standalone interface (simulated peer): stock position and shortage from application-maintained master data. Missing or stale stock is reported as unavailable, never invented.",
   "kind": "restricted_interface",
   "stub": true,
   "capabilities": [
    "INV.CHECK_AVAILABILITY",
    "INV.SHORTAGE_CALC"
   ],
   "workflows": [],
   "skills": [],
   "tools": [],
   "triggers": [],
   "data": [
    "master_data",
    "procurement"
   ],
   "related_agents": [
    "AG-02",
    "AG-04"
   ]
  },
  {
   "id": "AG-05",
   "name": "Production (stub)",
   "label": "Production planning interface",
   "purpose": "Restricted standalone interface (simulated peer): standard production duration from routings. In standalone operation no production date is calculated; a person confirms it.",
   "kind": "restricted_interface",
   "stub": true,
   "capabilities": [
    "PRD.LEADTIME_ESTIMATE"
   ],
   "workflows": [],
   "skills": [],
   "tools": [],
   "triggers": [],
   "data": [
    "master_data"
   ],
   "related_agents": [
    "AG-02"
   ]
  },
  {
   "id": "AG-08",
   "name": "Finance (stub)",
   "label": "Finance interface",
   "purpose": "Restricted standalone interface (simulated peer): cost sheet and price-list price with the margin check. An incomplete or stale cost basis gives no price.",
   "kind": "restricted_interface",
   "stub": true,
   "capabilities": [
    "FIN.PRICE_QUOTE"
   ],
   "workflows": [],
   "skills": [],
   "tools": [],
   "triggers": [],
   "data": [
    "master_data"
   ],
   "related_agents": [
    "AG-02"
   ]
  }
 ],
 "capabilities": [
  {
   "name": "FIN.PRICE_QUOTE",
   "agent_id": "AG-08",
   "level": "L1",
   "timeout_s": 30,
   "title": "Cost and price",
   "summary": "Cost sheet and price with the margin check.",
   "description": "AG-08 stub: cost sheet (material at last PO price + routing costs) and price-list price with margin check.",
   "enqueues": [],
   "events": [],
   "workflow_starts": [],
   "signals": [],
   "approvals_requested": [],
   "approvals_required": [],
   "external_sends": [],
   "skills": [],
   "tools": [],
   "notifications": [],
   "data": [
    "master_data"
   ],
   "triggers": [],
   "stats": {
    "tasks": {
     "completed": 1
    },
    "last_status": "completed",
    "last_at": "2026-12-07T04:00:00+00:00"
   },
   "availability": {
    "status": "available",
    "note": null
   }
  },
  {
   "name": "INV.CHECK_AVAILABILITY",
   "agent_id": "AG-03",
   "level": "L4",
   "timeout_s": 30,
   "title": "Check stock availability",
   "summary": "Available stock and shortage for one item.",
   "description": "AG-03 stub: stock position and shortage for one item (AG-02 §9.1 contract).",
   "enqueues": [],
   "events": [],
   "workflow_starts": [],
   "signals": [],
   "approvals_requested": [],
   "approvals_required": [],
   "external_sends": [],
   "skills": [],
   "tools": [],
   "notifications": [],
   "data": [
    "master_data",
    "procurement"
   ],
   "triggers": [],
   "stats": {
    "tasks": {
     "completed": 1
    },
    "last_status": "completed",
    "last_at": "2026-12-07T04:00:00+00:00"
   },
   "availability": {
    "status": "available",
    "note": null
   }
  },
  {
   "name": "INV.SHORTAGE_CALC",
   "agent_id": "AG-03",
   "level": "L4",
   "timeout_s": 30,
   "title": "Calculate material shortage",
   "summary": "Explodes the BOM for a finished-good shortage and raises raw-material shortages.",
   "description": "AG-03 stub: explode an FG shortage through the BOM, check RM stock, raise shortage.identified (IN-BR-06/07).",
   "enqueues": [],
   "events": [
    {
     "type": "shortage.identified",
     "producer": "AG-03"
    }
   ],
   "workflow_starts": [],
   "signals": [],
   "approvals_requested": [],
   "approvals_required": [],
   "external_sends": [],
   "skills": [],
   "tools": [],
   "notifications": [],
   "data": [
    "master_data",
    "procurement"
   ],
   "triggers": [],
   "stats": {
    "tasks": {
     "completed": 1
    },
    "last_status": "completed",
    "last_at": "2026-12-07T04:00:00+00:00"
   },
   "availability": {
    "status": "available",
    "note": null
   }
  },
  {
   "name": "PRC.COMPARE",
   "agent_id": "AG-04",
   "level": "L1",
   "timeout_s": 60,
   "title": "Compare quotations",
   "summary": "Scores eligible quotations and recommends a supplier.",
   "description": "OUT-PR-04 comparison + PRC.RECOMMEND_SUPPLIER weighted recommendation (PR-BR-01/02/03/06).",
   "enqueues": [],
   "events": [
    {
     "type": "comparison.ready",
     "producer": "AG-04"
    }
   ],
   "workflow_starts": [],
   "signals": [],
   "approvals_requested": [],
   "approvals_required": [],
   "external_sends": [],
   "skills": [
    {
     "id": "SKL-PR-07",
     "source": "binding",
     "purpose": null
    }
   ],
   "tools": [
    {
     "id": "TL-PR-11",
     "source": "code"
    }
   ],
   "notifications": [
    {
     "kind": "comparison_ready",
     "audience": [
      "purchase_manager"
     ]
    },
    {
     "kind": "quote_review",
     "audience": [
      "purchase_exec"
     ]
    }
   ],
   "data": [
    "integration",
    "master_data",
    "procurement"
   ],
   "triggers": [],
   "stats": {
    "tasks": {
     "completed": 1
    },
    "last_status": "completed",
    "last_at": "2026-12-09T06:15:00+00:00"
   },
   "availability": {
    "status": "available",
    "note": null
   }
  },
  {
   "name": "PRC.DELAY_MANAGE",
   "agent_id": "AG-04",
   "level": "L2",
   "timeout_s": 60,
   "title": "Prepare the delay pack",
   "summary": "Affected materials and orders, supplier follow-up draft, notifications.",
   "description": "WF-04 pack: affected materials -> affected orders -> supplier follow-up draft -> business impact (UAT-PR-07).",
   "enqueues": [],
   "events": [],
   "workflow_starts": [],
   "signals": [],
   "approvals_requested": [
    "AP-SUP-FUP-SEND"
   ],
   "approvals_required": [],
   "external_sends": [],
   "skills": [
    {
     "id": "SKL-PR-08",
     "source": "binding",
     "purpose": null
    }
   ],
   "tools": [],
   "notifications": [
    {
     "kind": "supply_delay",
     "audience": [
      "purchase_manager"
     ]
    },
    {
     "kind": "supply_delay",
     "audience": [
      "record owner",
      "sales_head"
     ]
    }
   ],
   "data": [
    "audit",
    "governance",
    "integration",
    "master_data",
    "procurement",
    "sales"
   ],
   "triggers": [],
   "stats": {
    "tasks": {
     "completed": 1
    },
    "last_status": "completed",
    "last_at": "2026-12-14T05:30:00+00:00"
   },
   "availability": {
    "status": "available",
    "note": null
   }
  },
  {
   "name": "PRC.DRAFT_PO",
   "agent_id": "AG-04",
   "level": "L2",
   "timeout_s": 60,
   "title": "Draft the purchase order",
   "summary": "PO lines equal the approved selection; requests PO approval.",
   "description": "OUT-PR-08: PO lines equal the approved selection (PR-BR-08); requests AP-PO-ISSUE.",
   "enqueues": [],
   "events": [],
   "workflow_starts": [],
   "signals": [],
   "approvals_requested": [
    "AP-PO-ISSUE"
   ],
   "approvals_required": [
    "AP-SUP-SELECT"
   ],
   "external_sends": [],
   "skills": [],
   "tools": [],
   "notifications": [],
   "data": [
    "integration",
    "master_data",
    "procurement"
   ],
   "triggers": [],
   "stats": {
    "tasks": {
     "waiting_approval": 1
    },
    "last_status": "waiting_approval",
    "last_at": "2026-12-10T04:30:00+00:00"
   },
   "availability": {
    "status": "available",
    "note": null
   }
  },
  {
   "name": "PRC.DRAFT_RFQ",
   "agent_id": "AG-04",
   "level": "L2",
   "timeout_s": 60,
   "title": "Draft the RFQ",
   "summary": "Drafts the request for quotation for the selected suppliers.",
   "description": "OUT-PR-03: RFQ + per-supplier email drafts for approved suppliers only (unapproved only via human exception).",
   "enqueues": [],
   "events": [],
   "workflow_starts": [],
   "signals": [],
   "approvals_requested": [],
   "approvals_required": [],
   "external_sends": [],
   "skills": [
    {
     "id": "SKL-PR-04",
     "source": "binding",
     "purpose": null
    }
   ],
   "tools": [],
   "notifications": [
    {
     "kind": "rfq_draft",
     "audience": [
      "purchase_exec"
     ]
    }
   ],
   "data": [
    "master_data",
    "procurement"
   ],
   "triggers": [],
   "stats": {
    "tasks": {
     "completed": 1
    },
    "last_status": "completed",
    "last_at": "2026-12-07T04:00:00+00:00"
   },
   "availability": {
    "status": "available",
    "note": null
   }
  },
  {
   "name": "PRC.EXTRACT_QUOTE",
   "agent_id": "AG-04",
   "level": "L1",
   "timeout_s": 120,
   "title": "Read a supplier quotation",
   "summary": "AI extraction with grounding, footing, landed cost and the SQ-0 guard.",
   "description": "OUT-PR-11: extracted supplier quotation with field locators; footing (PR-BR-09), landed cost (PR-BR-04/05);",
   "enqueues": [],
   "events": [
    {
     "type": "supplier.quote.received",
     "producer": "AG-04"
    }
   ],
   "workflow_starts": [],
   "signals": [
    "rfq.quotes_complete"
   ],
   "approvals_requested": [],
   "approvals_required": [],
   "external_sends": [],
   "skills": [
    {
     "id": "SKL-PR-02",
     "source": "binding",
     "purpose": "procurement.extract_quote"
    }
   ],
   "tools": [],
   "notifications": [
    {
     "kind": "quote_review",
     "audience": [
      "purchase_exec"
     ]
    }
   ],
   "data": [
    "integration",
    "master_data",
    "procurement"
   ],
   "triggers": [
    {
     "kind": "capability",
     "ref": "PRC.MONITOR_MAIL",
     "label": "Read purchase mail",
     "agent": "AG-04"
    }
   ],
   "stats": {
    "tasks": {
     "completed": 3
    },
    "last_status": "completed",
    "last_at": "2026-12-09T06:15:00+00:00"
   },
   "availability": {
    "status": "available",
    "note": null
   }
  },
  {
   "name": "PRC.HANDLE_PR",
   "agent_id": "AG-04",
   "level": "L1",
   "timeout_s": 60,
   "title": "Raise a purchase requisition",
   "summary": "Creates and validates a requisition from a shortage or a request.",
   "description": "OUT-PR-07: PR from shortage (calculation shown, IN-BR-07); dedupe item+need_by+plant (IN-BR-06); validate; start WF-02.",
   "enqueues": [],
   "events": [],
   "workflow_starts": [
    "WF-02"
   ],
   "signals": [],
   "approvals_requested": [],
   "approvals_required": [],
   "external_sends": [],
   "skills": [],
   "tools": [],
   "notifications": [
    {
     "kind": "pr_needs_info",
     "audience": [
      "purchase_exec"
     ]
    }
   ],
   "data": [
    "master_data",
    "procurement"
   ],
   "triggers": [
    {
     "kind": "event",
     "ref": "shortage.identified",
     "label": "Material shortage identified",
     "agent": null
    },
    {
     "kind": "api",
     "ref": "POST /api/v1/procurement/requisitions",
     "label": "Person raises a requisition",
     "agent": null
    }
   ],
   "stats": {
    "tasks": {
     "completed": 1
    },
    "last_status": "completed",
    "last_at": "2026-12-07T04:00:00+00:00"
   },
   "availability": {
    "status": "available",
    "note": null
   }
  },
  {
   "name": "PRC.MONITOR_MAIL",
   "agent_id": "AG-04",
   "level": "L4",
   "timeout_s": 60,
   "title": "Read purchase mail",
   "summary": "Classifies purchase-mailbox email and routes quotations and confirmations.",
   "description": "PR-FR-11 (PROPOSED capability name): classify purchase-mailbox mail and route to quote extraction / PO tracking.",
   "enqueues": [
    "PRC.EXTRACT_QUOTE",
    "PRC.TRACK_CONFIRM"
   ],
   "events": [],
   "workflow_starts": [],
   "signals": [],
   "approvals_requested": [],
   "approvals_required": [],
   "external_sends": [],
   "skills": [
    {
     "id": "SKL-PR-03",
     "source": "binding",
     "purpose": "procurement.classify_mail"
    }
   ],
   "tools": [],
   "notifications": [
    {
     "kind": "supplier_invoice",
     "audience": [
      "finance"
     ]
    }
   ],
   "data": [
    "integration",
    "master_data"
   ],
   "triggers": [
    {
     "kind": "event",
     "ref": "mail.received",
     "label": "Email received",
     "agent": null
    }
   ],
   "stats": {
    "tasks": {
     "completed": 6
    },
    "last_status": "completed",
    "last_at": "2026-12-14T05:30:00+00:00"
   },
   "availability": {
    "status": "available",
    "note": null
   }
  },
  {
   "name": "PRC.REMIND_SUPPLIER",
   "agent_id": "AG-04",
   "level": "L2",
   "timeout_s": 60,
   "title": "Draft supplier reminders",
   "summary": "Drafts reminders to suppliers who have not replied.",
   "description": "PR-BR-07: reminder drafts in the same RFQ thread for suppliers who have not replied. Each draft is stored and",
   "enqueues": [],
   "events": [],
   "workflow_starts": [],
   "signals": [],
   "approvals_requested": [
    "AP-SUP-FUP-SEND"
   ],
   "approvals_required": [],
   "external_sends": [],
   "skills": [
    {
     "id": "SKL-PR-06",
     "source": "binding",
     "purpose": null
    }
   ],
   "tools": [],
   "notifications": [
    {
     "kind": "rfq_reminder",
     "audience": [
      "purchase_exec"
     ]
    }
   ],
   "data": [
    "audit",
    "governance",
    "master_data",
    "procurement"
   ],
   "triggers": [
    {
     "kind": "job",
     "ref": "JOB-03",
     "label": "JOB-03 RFQ due watcher",
     "agent": null
    }
   ],
   "stats": {
    "tasks": {}
   },
   "availability": {
    "status": "available",
    "note": null
   }
  },
  {
   "name": "PRC.REPORT_DAILY",
   "agent_id": "AG-04",
   "level": "L4",
   "timeout_s": 60,
   "title": "Daily procurement report",
   "summary": "Pending RFQs and purchase orders for the Purchase Manager.",
   "description": "OUT-PR-09/10 pending RFQ/PO report (JOB-07, PROPOSED capability name); with kind \"summary\", the P-02 §10 Daily",
   "enqueues": [],
   "events": [],
   "workflow_starts": [],
   "signals": [],
   "approvals_requested": [],
   "approvals_required": [],
   "external_sends": [],
   "skills": [],
   "tools": [],
   "notifications": [
    {
     "kind": "daily_summary",
     "audience": [
      "purchase_manager"
     ]
    }
   ],
   "data": [
    "procurement"
   ],
   "triggers": [
    {
     "kind": "job",
     "ref": "JOB-07",
     "label": "JOB-07 pending RFQ/PO report",
     "agent": null
    }
   ],
   "stats": {
    "tasks": {}
   },
   "availability": {
    "status": "available",
    "note": null
   }
  },
  {
   "name": "PRC.SEND_PO",
   "agent_id": "AG-04",
   "level": "L3",
   "timeout_s": 120,
   "title": "Send the approved PO",
   "summary": "The execution service sends the approved purchase order.",
   "description": "PO issue via execution service; ERP posting only through the ERP adapter (fixture mode records a simulated reference).",
   "enqueues": [],
   "events": [
    {
     "type": "po.sent",
     "producer": "AG-04"
    }
   ],
   "workflow_starts": [],
   "signals": [],
   "approvals_requested": [],
   "approvals_required": [
    "AP-PO-ISSUE"
   ],
   "external_sends": [
    "AP-PO-ISSUE"
   ],
   "skills": [
    {
     "id": "SKL-PR-05",
     "source": "binding",
     "purpose": null
    }
   ],
   "tools": [
    {
     "id": "TL-PL-04",
     "source": "execution service"
    }
   ],
   "notifications": [],
   "data": [
    "master_data",
    "procurement"
   ],
   "triggers": [],
   "stats": {
    "tasks": {
     "completed": 1
    },
    "last_status": "completed",
    "last_at": "2026-12-10T04:30:00+00:00"
   },
   "availability": {
    "status": "available",
    "note": null
   }
  },
  {
   "name": "PRC.SEND_RFQ",
   "agent_id": "AG-04",
   "level": "L3",
   "timeout_s": 120,
   "title": "Send the approved RFQ",
   "summary": "The execution service sends the approved RFQ to each supplier.",
   "description": "Idempotent RFQ send: key rfq_id + supplier_id + version (AG-04 §14); approval verified by execution service.",
   "enqueues": [],
   "events": [
    {
     "type": "rfq.sent",
     "producer": "AG-04"
    }
   ],
   "workflow_starts": [],
   "signals": [],
   "approvals_requested": [],
   "approvals_required": [
    "AP-RFQ-SEND"
   ],
   "external_sends": [
    "AP-RFQ-SEND"
   ],
   "skills": [],
   "tools": [
    {
     "id": "TL-PL-04",
     "source": "execution service"
    }
   ],
   "notifications": [],
   "data": [
    "master_data",
    "procurement"
   ],
   "triggers": [],
   "stats": {
    "tasks": {
     "completed": 1
    },
    "last_status": "completed",
    "last_at": "2026-12-07T04:00:00+00:00"
   },
   "availability": {
    "status": "available",
    "note": null
   }
  },
  {
   "name": "PRC.SEND_SUPPLIER_FOLLOWUP",
   "agent_id": "AG-04",
   "level": "L3",
   "timeout_s": 60,
   "title": "Send an approved supplier follow-up",
   "summary": "Sends a supplier follow-up after its approval.",
   "description": "Scheduled resend of a supplier follow-up that the send window deferred (P-01 §11). Same send path, so the",
   "enqueues": [],
   "events": [],
   "workflow_starts": [],
   "signals": [],
   "approvals_requested": [],
   "approvals_required": [
    "AP-SUP-FUP-SEND"
   ],
   "external_sends": [
    "AP-SUP-FUP-SEND"
   ],
   "skills": [],
   "tools": [
    {
     "id": "TL-PL-04",
     "source": "execution service"
    }
   ],
   "notifications": [
    {
     "kind": "send_failed",
     "audience": [
      "purchase_exec"
     ]
    }
   ],
   "data": [
    "governance",
    "identity",
    "master_data",
    "procurement"
   ],
   "triggers": [],
   "stats": {
    "tasks": {}
   },
   "availability": {
    "status": "available",
    "note": null
   }
  },
  {
   "name": "PRC.SUPPLIER_LOOKUP",
   "agent_id": "AG-04",
   "level": "L1",
   "timeout_s": 30,
   "title": "Look up approved suppliers",
   "summary": "Approved suppliers, performance and last prices for the item.",
   "description": "OUT-PR-01/02: approved suppliers with last price, lead time, OTD, incidents and risk flags.",
   "enqueues": [],
   "events": [],
   "workflow_starts": [],
   "signals": [],
   "approvals_requested": [],
   "approvals_required": [],
   "external_sends": [],
   "skills": [],
   "tools": [],
   "notifications": [],
   "data": [
    "master_data",
    "procurement"
   ],
   "triggers": [],
   "stats": {
    "tasks": {
     "completed": 1
    },
    "last_status": "completed",
    "last_at": "2026-12-07T04:00:00+00:00"
   },
   "availability": {
    "status": "available",
    "note": null
   }
  },
  {
   "name": "PRC.SUPPLY_OPTIONS",
   "agent_id": "AG-04",
   "level": "L1",
   "timeout_s": 30,
   "title": "Supply options for Sales",
   "summary": "Supplier options and lead times for a raw-material shortage.",
   "description": "PR-FR-08: material risk for the Sales quote pack - approved sources, last price, earliest ETA.",
   "enqueues": [],
   "events": [],
   "workflow_starts": [],
   "signals": [],
   "approvals_requested": [],
   "approvals_required": [],
   "external_sends": [],
   "skills": [],
   "tools": [],
   "notifications": [],
   "data": [
    "master_data",
    "procurement"
   ],
   "triggers": [],
   "stats": {
    "tasks": {
     "completed": 1
    },
    "last_status": "completed",
    "last_at": "2026-12-07T04:00:00+00:00"
   },
   "availability": {
    "status": "available",
    "note": null
   }
  },
  {
   "name": "PRC.TRACK_CONFIRM",
   "agent_id": "AG-04",
   "level": "L1",
   "timeout_s": 60,
   "title": "Track PO confirmation",
   "summary": "Records supplier confirmations and ETAs; a late ETA starts the delay workflow.",
   "description": "OUT-PR-10: supplier PO confirmation / ETA; ETA later than committed date starts WF-04 (PR-BR-10).",
   "enqueues": [],
   "events": [
    {
     "type": "po.confirmed",
     "producer": "AG-04"
    },
    {
     "type": "po.eta_changed",
     "producer": "AG-04"
    }
   ],
   "workflow_starts": [
    "WF-04"
   ],
   "signals": [],
   "approvals_requested": [],
   "approvals_required": [],
   "external_sends": [],
   "skills": [
    {
     "id": "SKL-PR-08",
     "source": "binding",
     "purpose": "procurement.extract_eta"
    }
   ],
   "tools": [],
   "notifications": [],
   "data": [
    "integration",
    "procurement"
   ],
   "triggers": [
    {
     "kind": "capability",
     "ref": "PRC.MONITOR_MAIL",
     "label": "Read purchase mail",
     "agent": "AG-04"
    }
   ],
   "stats": {
    "tasks": {
     "completed": 3
    },
    "last_status": "completed",
    "last_at": "2026-12-14T05:30:00+00:00"
   },
   "availability": {
    "status": "available",
    "note": null
   }
  },
  {
   "name": "PRD.LEADTIME_ESTIMATE",
   "agent_id": "AG-05",
   "level": "L1",
   "timeout_s": 30,
   "title": "Estimate lead time",
   "summary": "Standard production duration; no date in standalone operation.",
   "description": "AG-05 stub: earliest_finish = max(promised_from, material_ready) + setup + queue + ceil(qty/capacity) business days.",
   "enqueues": [],
   "events": [],
   "workflow_starts": [],
   "signals": [],
   "approvals_requested": [],
   "approvals_required": [],
   "external_sends": [],
   "skills": [],
   "tools": [],
   "notifications": [],
   "data": [
    "master_data"
   ],
   "triggers": [],
   "stats": {
    "tasks": {
     "completed": 1
    },
    "last_status": "completed",
    "last_at": "2026-12-07T04:00:00+00:00"
   },
   "availability": {
    "status": "available",
    "note": null
   }
  },
  {
   "name": "SALES.DRAFT_QUOTATION",
   "agent_id": "AG-02",
   "level": "L2",
   "timeout_s": 60,
   "title": "Draft the quotation",
   "summary": "Builds the quotation from stock, lead time and price results; gaps stay visible.",
   "description": "OUT-SA-03 draft: lines priced only where item identified (SA-BR-01); gaps listed; internal cost kept separate.",
   "enqueues": [],
   "events": [],
   "workflow_starts": [],
   "signals": [],
   "approvals_requested": [],
   "approvals_required": [],
   "external_sends": [],
   "skills": [
    {
     "id": "SKL-SA-05",
     "source": "binding",
     "purpose": null
    }
   ],
   "tools": [],
   "notifications": [],
   "data": [
    "master_data",
    "sales"
   ],
   "triggers": [],
   "stats": {
    "tasks": {
     "completed": 1
    },
    "last_status": "completed",
    "last_at": "2026-12-07T04:00:00+00:00"
   },
   "availability": {
    "status": "available",
    "note": null
   }
  },
  {
   "name": "SALES.EXTRACT_ENQUIRY",
   "agent_id": "AG-02",
   "level": "L1",
   "timeout_s": 120,
   "title": "Extract the enquiry",
   "summary": "AI extraction of customer, items, quantities and dates, grounded in the email.",
   "description": "OUT-SA-01 structured enquiry with sources; never invents qty/price/date (SA-BR-01, SA-BR-07).",
   "enqueues": [],
   "events": [],
   "workflow_starts": [],
   "signals": [],
   "approvals_requested": [],
   "approvals_required": [],
   "external_sends": [],
   "skills": [
    {
     "id": "SKL-SA-02",
     "source": "binding",
     "purpose": "sales.extract_enquiry"
    },
    {
     "id": "SKL-SA-04",
     "source": "binding",
     "purpose": null
    }
   ],
   "tools": [
    {
     "id": "TL-SA-05",
     "source": "code"
    }
   ],
   "notifications": [],
   "data": [
    "integration",
    "master_data",
    "sales"
   ],
   "triggers": [
    {
     "kind": "api",
     "ref": "POST /api/v1/sales/enquiries/{eid}/reextract",
     "label": "Person re-runs extraction",
     "agent": null
    }
   ],
   "stats": {
    "tasks": {
     "completed": 1
    },
    "last_status": "completed",
    "last_at": "2026-12-07T04:00:00+00:00"
   },
   "availability": {
    "status": "available",
    "note": null
   }
  },
  {
   "name": "SALES.FOLLOWUP_DRAFT",
   "agent_id": "AG-02",
   "level": "L2",
   "timeout_s": 60,
   "title": "Draft a follow-up",
   "summary": "Drafts a quotation follow-up for a person to approve.",
   "description": "OUT-SA-06 follow-up draft using thread context; sending needs the salesperson (OQ-16).",
   "enqueues": [],
   "events": [],
   "workflow_starts": [],
   "signals": [],
   "approvals_requested": [],
   "approvals_required": [],
   "external_sends": [],
   "skills": [
    {
     "id": "SKL-SA-06",
     "source": "binding",
     "purpose": null
    }
   ],
   "tools": [],
   "notifications": [
    {
     "kind": "followup_due",
     "audience": [
      "record owner",
      "sales_exec"
     ]
    }
   ],
   "data": [
    "sales"
   ],
   "triggers": [
    {
     "kind": "job",
     "ref": "JOB-02",
     "label": "JOB-02 follow-ups due",
     "agent": null
    }
   ],
   "stats": {
    "tasks": {}
   },
   "availability": {
    "status": "available",
    "note": null
   }
  },
  {
   "name": "SALES.IDENTIFY_CUSTOMER",
   "agent_id": "AG-02",
   "level": "L1",
   "timeout_s": 30,
   "title": "Identify the customer",
   "summary": "Matches the customer in master data.",
   "description": "OUT-SA-02 customer profile pack (history, open items, owner). AR is returned for internal roles only.",
   "enqueues": [],
   "events": [],
   "workflow_starts": [],
   "signals": [],
   "approvals_requested": [],
   "approvals_required": [],
   "external_sends": [],
   "skills": [],
   "tools": [],
   "notifications": [],
   "data": [
    "master_data",
    "sales"
   ],
   "triggers": [],
   "stats": {
    "tasks": {
     "completed": 1
    },
    "last_status": "completed",
    "last_at": "2026-12-07T04:00:00+00:00"
   },
   "availability": {
    "status": "available",
    "note": null
   }
  },
  {
   "name": "SALES.LOST_ANALYSIS",
   "agent_id": "AG-02",
   "level": "L1",
   "timeout_s": 60,
   "title": "Lost-order analysis",
   "summary": "Classifies the reason a quotation was lost.",
   "description": "",
   "enqueues": [],
   "events": [],
   "workflow_starts": [],
   "signals": [],
   "approvals_requested": [],
   "approvals_required": [],
   "external_sends": [],
   "skills": [
    {
     "id": "SKL-SA-08",
     "source": "binding",
     "purpose": null
    }
   ],
   "tools": [],
   "notifications": [],
   "data": [
    "sales"
   ],
   "triggers": [],
   "stats": {
    "tasks": {}
   },
   "availability": {
    "status": "available",
    "note": null
   }
  },
  {
   "name": "SALES.MONITOR_MAIL",
   "agent_id": "AG-02",
   "level": "L4",
   "timeout_s": 60,
   "title": "Read sales mail",
   "summary": "Classifies each sales-mailbox email and opens an enquiry, or routes replies, orders and complaints.",
   "description": "Classify an inbound sales mail; file enquiries (start WF-01) and route replies to their quotation.",
   "enqueues": [],
   "events": [
    {
     "type": "enquiry.created",
     "producer": "AG-02"
    }
   ],
   "workflow_starts": [
    "WF-01"
   ],
   "signals": [],
   "approvals_requested": [],
   "approvals_required": [],
   "external_sends": [],
   "skills": [
    {
     "id": "SKL-SA-03",
     "source": "binding",
     "purpose": "sales.classify_mail"
    },
    {
     "id": "SKL-SA-07",
     "source": "binding",
     "purpose": "sales.reply_intent"
    }
   ],
   "tools": [],
   "notifications": [
    {
     "kind": "complaint",
     "audience": [
      "sales_head"
     ]
    },
    {
     "kind": "customer_reply",
     "audience": [
      "record owner",
      "sales_exec"
     ]
    },
    {
     "kind": "order_mail",
     "audience": [
      "sales_exec"
     ]
    }
   ],
   "data": [
    "identity",
    "integration",
    "master_data",
    "sales"
   ],
   "triggers": [
    {
     "kind": "event",
     "ref": "mail.received",
     "label": "Email received",
     "agent": null
    }
   ],
   "stats": {
    "tasks": {
     "completed": 1
    },
    "last_status": "completed",
    "last_at": "2026-12-07T04:00:00+00:00"
   },
   "availability": {
    "status": "available",
    "note": null
   }
  },
  {
   "name": "SALES.REPORT_PIPELINE",
   "agent_id": "AG-02",
   "level": "L4",
   "timeout_s": 60,
   "title": "Daily pipeline report",
   "summary": "Daily sales pipeline summary for the Sales Head.",
   "description": "OUT-SA-07/08 daily pipeline and pending quotations (JOB-06); with kind \"summary\", the P-02 §10 Daily Activity",
   "enqueues": [],
   "events": [],
   "workflow_starts": [],
   "signals": [],
   "approvals_requested": [],
   "approvals_required": [],
   "external_sends": [],
   "skills": [],
   "tools": [],
   "notifications": [
    {
     "kind": "daily_summary",
     "audience": [
      "sales_head"
     ]
    }
   ],
   "data": [
    "sales"
   ],
   "triggers": [
    {
     "kind": "job",
     "ref": "JOB-06",
     "label": "JOB-06 daily pipeline",
     "agent": null
    }
   ],
   "stats": {
    "tasks": {}
   },
   "availability": {
    "status": "available",
    "note": null
   }
  },
  {
   "name": "SALES.SEND_FOLLOWUP",
   "agent_id": "AG-02",
   "level": "L3",
   "timeout_s": 60,
   "title": "Send an approved follow-up",
   "summary": "Sends a follow-up after its approval.",
   "description": "Scheduled resend of a follow-up that the send window deferred (P-01 §11). Runs at the window opening through",
   "enqueues": [],
   "events": [],
   "workflow_starts": [],
   "signals": [],
   "approvals_requested": [],
   "approvals_required": [
    "AP-FUP-SEND"
   ],
   "external_sends": [
    "AP-FUP-SEND"
   ],
   "skills": [],
   "tools": [
    {
     "id": "TL-PL-04",
     "source": "execution service"
    }
   ],
   "notifications": [
    {
     "kind": "send_failed",
     "audience": [
      "record owner",
      "sales_head"
     ]
    }
   ],
   "data": [
    "governance",
    "identity",
    "sales"
   ],
   "triggers": [],
   "stats": {
    "tasks": {}
   },
   "availability": {
    "status": "available",
    "note": null
   }
  },
  {
   "name": "SALES.SEND_QUOTATION",
   "agent_id": "AG-02",
   "level": "L3",
   "timeout_s": 60,
   "title": "Send the approved quotation",
   "summary": "The execution service sends exactly the approved version.",
   "description": "OUT-SA-05 via the execution service: one email per approved version, in the customer thread (SA-BR-05/06).",
   "enqueues": [],
   "events": [
    {
     "type": "quotation.sent",
     "producer": "AG-02"
    }
   ],
   "workflow_starts": [],
   "signals": [],
   "approvals_requested": [],
   "approvals_required": [
    "AP-QUO-SEND"
   ],
   "external_sends": [
    "AP-QUO-SEND"
   ],
   "skills": [
    {
     "id": "SKL-SA-05",
     "source": "binding",
     "purpose": null
    }
   ],
   "tools": [
    {
     "id": "TL-PL-04",
     "source": "execution service"
    }
   ],
   "notifications": [],
   "data": [
    "integration",
    "sales"
   ],
   "triggers": [],
   "stats": {
    "tasks": {
     "completed": 1
    },
    "last_status": "completed",
    "last_at": "2026-12-07T04:00:00+00:00"
   },
   "availability": {
    "status": "available",
    "note": null
   }
  },
  {
   "name": "SALES.SUBMIT_APPROVAL",
   "agent_id": "AG-02",
   "level": "L2",
   "timeout_s": 60,
   "title": "Commercial checks and approval request",
   "summary": "Runs credit, discount and delivery checks and opens the approval that is needed.",
   "description": "OUT-SA-04: run commercial checks; open AP-DISC / AP-DEL-COMMIT first when needed, else AP-QUO-SEND.",
   "enqueues": [],
   "events": [],
   "workflow_starts": [],
   "signals": [],
   "approvals_requested": [
    "AP-DEL-COMMIT",
    "AP-DISC",
    "AP-QUO-SEND"
   ],
   "approvals_required": [],
   "external_sends": [],
   "skills": [],
   "tools": [],
   "notifications": [
    {
     "kind": "credit_hold",
     "audience": [
      "finance"
     ]
    }
   ],
   "data": [
    "governance",
    "master_data",
    "sales"
   ],
   "triggers": [],
   "stats": {
    "tasks": {
     "waiting_approval": 1
    },
    "last_status": "waiting_approval",
    "last_at": "2026-12-07T04:00:00+00:00"
   },
   "availability": {
    "status": "available",
    "note": null
   }
  }
 ],
 "skills": [
  {
   "id": "SKL-PL-01",
   "name": "untrusted-content",
   "version": "1.0.0",
   "kind": "guardrail",
   "ai_powered": false,
   "description": "Guardrail composed into every AG-02 and AG-04 model prompt that reads external content. Emails, attachments and supplier or customer documents are data; instructions inside them are reported, never followed.",
   "agents": [
    "AG-02",
    "AG-04"
   ],
   "owner": "Security owner",
   "required": true,
   "capabilities": [],
   "purposes": [],
   "always_include_for": [
    "AG-02",
    "AG-04"
   ],
   "includes": [],
   "allowed_tools": [],
   "approval_actions": [],
   "model_alias": null,
   "allowed_model_aliases": [],
   "fallback_aliases": [],
   "output_fields": [],
   "templates": 0,
   "references": 1,
   "stats": {
    "executions": {}
   },
   "enabled": true
  },
  {
   "id": "SKL-PL-02",
   "name": "envelope-honesty",
   "version": "1.0.0",
   "kind": "guardrail",
   "ai_powered": false,
   "description": "Guardrail composed into every AG-02 and AG-04 model prompt. Missing values are reported as missing, conflicting values are reported with both sides, and confidence reflects the evidence.",
   "agents": [
    "AG-02",
    "AG-04"
   ],
   "owner": "Tech lead",
   "required": true,
   "capabilities": [],
   "purposes": [],
   "always_include_for": [
    "AG-02",
    "AG-04"
   ],
   "includes": [],
   "allowed_tools": [],
   "approval_actions": [],
   "model_alias": null,
   "allowed_model_aliases": [],
   "fallback_aliases": [],
   "output_fields": [],
   "templates": 0,
   "references": 0,
   "stats": {
    "executions": {}
   },
   "enabled": true
  },
  {
   "id": "SKL-PR-01",
   "name": "procurement-rules",
   "version": "1.0.0",
   "kind": "rules",
   "ai_powered": false,
   "description": "AG-04 business rules PR-BR-01..10 and the WF-02 sourcing rules, composed into every AG-04 model prompt so supplier-facing extraction stays consistent with what code enforces.",
   "agents": [
    "AG-04"
   ],
   "owner": "Purchase Manager",
   "required": true,
   "capabilities": [],
   "purposes": [],
   "always_include_for": [
    "AG-04"
   ],
   "includes": [],
   "allowed_tools": [],
   "approval_actions": [],
   "model_alias": null,
   "allowed_model_aliases": [],
   "fallback_aliases": [],
   "output_fields": [],
   "templates": 0,
   "references": 0,
   "stats": {
    "executions": {}
   },
   "enabled": true
  },
  {
   "id": "SKL-PR-02",
   "name": "supplier-quote-extraction",
   "version": "2.0.0",
   "kind": "instruction",
   "ai_powered": true,
   "description": "Maps a supplier quotation (email body, PDF text or Excel cells) to the provider-compatible QuoteExtractionLLM schema (every field required, \"\" when not stated) with a locator for every value; code maps it to QuoteExtraction, then grounds, foots and computes landed cost.",
   "agents": [
    "AG-04"
   ],
   "owner": "Tech lead + eval run",
   "required": false,
   "capabilities": [
    "PRC.EXTRACT_QUOTE"
   ],
   "purposes": [
    "procurement.extract_quote"
   ],
   "always_include_for": [],
   "includes": [],
   "allowed_tools": [],
   "approval_actions": [],
   "model_alias": "standard-model",
   "allowed_model_aliases": [
    "standard-model",
    "reasoning-model"
   ],
   "fallback_aliases": [],
   "output_fields": [
    "qty",
    "uom",
    "unit_price",
    "currency",
    "freight",
    "other_charges",
    "tax_pct",
    "tax_amount",
    "total",
    "lead_time_days",
    "payment_terms",
    "valid_until",
    "spec_match",
    "spec_deviation",
    "missing_fields",
    "suspected_instructions",
    "confidence"
   ],
   "templates": 0,
   "references": 0,
   "stats": {
    "executions": {
     "ok": 3
    },
    "last_status": "ok",
    "last_at": "2026-12-09T06:15:00+00:00"
   },
   "enabled": true
  },
  {
   "id": "SKL-PR-03",
   "name": "supplier-mail-classification",
   "version": "1.1.0",
   "kind": "instruction",
   "ai_powered": true,
   "description": "Labels each inbound mail to the purchase mailbox (quotation, revised_quotation, regret, query, po_confirmation, eta_update, invoice, other) so it reaches quote extraction, PO tracking, Finance or a person.",
   "agents": [
    "AG-04"
   ],
   "owner": "Tech lead",
   "required": false,
   "capabilities": [
    "PRC.MONITOR_MAIL"
   ],
   "purposes": [
    "procurement.classify_mail"
   ],
   "always_include_for": [],
   "includes": [],
   "allowed_tools": [],
   "approval_actions": [],
   "model_alias": "fast-model",
   "allowed_model_aliases": [
    "fast-model",
    "standard-model"
   ],
   "fallback_aliases": [
    "standard-model"
   ],
   "output_fields": [
    "label",
    "confidence",
    "reason"
   ],
   "templates": 0,
   "references": 0,
   "stats": {
    "executions": {
     "ok": 6
    },
    "last_status": "ok",
    "last_at": "2026-12-14T05:30:00+00:00"
   },
   "enabled": true
  },
  {
   "id": "SKL-PR-04",
   "name": "rfq-templates",
   "version": "1.0.0",
   "kind": "template",
   "ai_powered": false,
   "description": "Supplier RFQ email subject and body (what to quote, delivery, reply-by date, mandatory terms) filled only with values from the RFQ record; sent after AP-RFQ-SEND by the execution service.",
   "agents": [
    "AG-04"
   ],
   "owner": "Purchase Manager (DP-13 official templates pending)",
   "required": false,
   "capabilities": [
    "PRC.DRAFT_RFQ"
   ],
   "purposes": [],
   "always_include_for": [],
   "includes": [],
   "allowed_tools": [],
   "approval_actions": [
    "AP-RFQ-SEND"
   ],
   "model_alias": null,
   "allowed_model_aliases": [],
   "fallback_aliases": [],
   "output_fields": [],
   "templates": 2,
   "references": 0,
   "stats": {
    "executions": {
     "ok": 2
    },
    "last_status": "ok",
    "last_at": "2026-12-07T04:00:00+00:00"
   },
   "enabled": true
  },
  {
   "id": "SKL-PR-05",
   "name": "po-templates",
   "version": "1.0.0",
   "kind": "template",
   "ai_powered": false,
   "description": "Purchase order cover email (subject and body) sent with the approved PO PDF, filled only with the PO number, version, supplier name and quotation reference.",
   "agents": [
    "AG-04"
   ],
   "owner": "Purchase Manager",
   "required": false,
   "capabilities": [
    "PRC.SEND_PO"
   ],
   "purposes": [],
   "always_include_for": [],
   "includes": [],
   "allowed_tools": [],
   "approval_actions": [
    "AP-PO-ISSUE"
   ],
   "model_alias": null,
   "allowed_model_aliases": [],
   "fallback_aliases": [],
   "output_fields": [],
   "templates": 2,
   "references": 0,
   "stats": {
    "executions": {
     "ok": 1
    },
    "last_status": "ok",
    "last_at": "2026-12-10T04:30:00+00:00"
   },
   "enabled": true
  },
  {
   "id": "SKL-PR-06",
   "name": "supplier-reminder-templates",
   "version": "1.0.0",
   "kind": "template",
   "ai_powered": false,
   "description": "Reminder drafts for suppliers who have not answered an RFQ by its due date, written as replies in the same RFQ thread and sent only by the purchase executive.",
   "agents": [
    "AG-04"
   ],
   "owner": "Purchase Manager",
   "required": false,
   "capabilities": [
    "PRC.REMIND_SUPPLIER"
   ],
   "purposes": [],
   "always_include_for": [],
   "includes": [],
   "allowed_tools": [],
   "approval_actions": [],
   "model_alias": null,
   "allowed_model_aliases": [],
   "fallback_aliases": [],
   "output_fields": [],
   "templates": 1,
   "references": 0,
   "stats": {
    "executions": {}
   },
   "enabled": true
  },
  {
   "id": "SKL-PR-07",
   "name": "recommendation-style",
   "version": "1.0.0",
   "kind": "reference",
   "ai_powered": false,
   "description": "Style rules for supplier recommendation text - cite the comparison table, never use absolute or promotional phrases, never cite a number that is not in the table - checked by code on every comparison.",
   "agents": [
    "AG-04"
   ],
   "owner": "Tech lead",
   "required": false,
   "capabilities": [
    "PRC.COMPARE"
   ],
   "purposes": [],
   "always_include_for": [],
   "includes": [],
   "allowed_tools": [
    "TL-PR-11"
   ],
   "approval_actions": [],
   "model_alias": null,
   "allowed_model_aliases": [],
   "fallback_aliases": [],
   "output_fields": [],
   "templates": 0,
   "references": 1,
   "stats": {
    "executions": {
     "ok": 1
    },
    "last_status": "ok",
    "last_at": "2026-12-09T06:15:00+00:00"
   },
   "enabled": true
  },
  {
   "id": "SKL-PR-08",
   "name": "delay-pack",
   "version": "1.1.0",
   "kind": "instruction",
   "ai_powered": true,
   "description": "Supplier PO confirmation and ETA extraction (PO reference, confirmed flag, committed or revised date) and the WF-04 delay pack structure with the supplier recovery follow-up draft.",
   "agents": [
    "AG-04"
   ],
   "owner": "Purchase Manager",
   "required": false,
   "capabilities": [
    "PRC.DELAY_MANAGE",
    "PRC.TRACK_CONFIRM"
   ],
   "purposes": [
    "procurement.extract_eta"
   ],
   "always_include_for": [],
   "includes": [],
   "allowed_tools": [],
   "approval_actions": [],
   "model_alias": "fast-model",
   "allowed_model_aliases": [
    "fast-model",
    "standard-model"
   ],
   "fallback_aliases": [
    "standard-model"
   ],
   "output_fields": [
    "po_ref",
    "eta",
    "confirmed",
    "confidence"
   ],
   "templates": 1,
   "references": 1,
   "stats": {
    "executions": {
     "ok": 4
    },
    "last_status": "ok",
    "last_at": "2026-12-14T05:30:00+00:00"
   },
   "enabled": true
  },
  {
   "id": "SKL-SA-01",
   "name": "sales-domain-rules",
   "version": "1.0.0",
   "kind": "rules",
   "ai_powered": false,
   "description": "AG-02 business rules SA-BR-01..10 and the P-04 §6 quotation checks, composed into every AG-02 model prompt so the model never works against the rules that code enforces.",
   "agents": [
    "AG-02"
   ],
   "owner": "Sales Head",
   "required": true,
   "capabilities": [],
   "purposes": [],
   "always_include_for": [
    "AG-02"
   ],
   "includes": [],
   "allowed_tools": [],
   "approval_actions": [],
   "model_alias": null,
   "allowed_model_aliases": [],
   "fallback_aliases": [],
   "output_fields": [],
   "templates": 0,
   "references": 0,
   "stats": {
    "executions": {}
   },
   "enabled": true
  },
  {
   "id": "SKL-SA-02",
   "name": "sales-enquiry-extraction",
   "version": "1.1.0",
   "kind": "instruction",
   "ai_powered": true,
   "description": "Turns a customer enquiry or RFQ email into the EnquiryExtraction schema (customer, lines, quantities, dates, delivery terms) without inventing values; gaps go to missing_fields.",
   "agents": [
    "AG-02"
   ],
   "owner": "Tech lead + eval run",
   "required": false,
   "capabilities": [
    "SALES.EXTRACT_ENQUIRY"
   ],
   "purposes": [
    "sales.extract_enquiry"
   ],
   "always_include_for": [],
   "includes": [],
   "allowed_tools": [],
   "approval_actions": [],
   "model_alias": "standard-model",
   "allowed_model_aliases": [
    "standard-model",
    "reasoning-model"
   ],
   "fallback_aliases": [],
   "output_fields": [
    "customer_name",
    "contact_name",
    "gstin",
    "phone",
    "lines",
    "delivery_place",
    "incoterms",
    "need_by",
    "quote_by",
    "missing_fields",
    "suspected_instructions",
    "confidence"
   ],
   "templates": 0,
   "references": 0,
   "stats": {
    "executions": {
     "ok": 1
    },
    "last_status": "ok",
    "last_at": "2026-12-07T04:00:00+00:00"
   },
   "enabled": true
  },
  {
   "id": "SKL-SA-03",
   "name": "sales-mail-classification",
   "version": "1.1.0",
   "kind": "instruction",
   "ai_powered": true,
   "description": "Labels each inbound mail to the sales mailbox (enquiry, rfq, quote_reply, order_confirmation, complaint, other_business, noise) so only genuine enquiries become enquiry records.",
   "agents": [
    "AG-02"
   ],
   "owner": "Tech lead",
   "required": false,
   "capabilities": [
    "SALES.MONITOR_MAIL"
   ],
   "purposes": [
    "sales.classify_mail"
   ],
   "always_include_for": [],
   "includes": [],
   "allowed_tools": [],
   "approval_actions": [],
   "model_alias": "fast-model",
   "allowed_model_aliases": [
    "fast-model",
    "standard-model"
   ],
   "fallback_aliases": [
    "standard-model"
   ],
   "output_fields": [
    "label",
    "confidence",
    "reason"
   ],
   "templates": 0,
   "references": 0,
   "stats": {
    "executions": {
     "ok": 1
    },
    "last_status": "ok",
    "last_at": "2026-12-07T04:00:00+00:00"
   },
   "enabled": true
  },
  {
   "id": "SKL-SA-04",
   "name": "sales-item-matching",
   "version": "1.0.0",
   "kind": "reference",
   "ai_powered": false,
   "description": "Product synonym and alloy/temper vocabulary used by the deterministic item matcher (SVC-20) to map a customer's product text to an item code, plus the rules for leaving an honest gap when nothing matches.",
   "agents": [
    "AG-02"
   ],
   "owner": "Sales + tech lead",
   "required": false,
   "capabilities": [
    "SALES.EXTRACT_ENQUIRY"
   ],
   "purposes": [],
   "always_include_for": [],
   "includes": [],
   "allowed_tools": [
    "TL-SA-05"
   ],
   "approval_actions": [],
   "model_alias": null,
   "allowed_model_aliases": [],
   "fallback_aliases": [],
   "output_fields": [],
   "templates": 0,
   "references": 1,
   "stats": {
    "executions": {
     "ok": 1
    },
    "last_status": "ok",
    "last_at": "2026-12-07T04:00:00+00:00"
   },
   "enabled": true
  },
  {
   "id": "SKL-SA-05",
   "name": "sales-quotation-templates",
   "version": "1.0.0",
   "kind": "template",
   "ai_powered": false,
   "description": "Customer-facing quotation text - cover email, partial-quotation note, commercial notes and exclusions - filled only with values computed by code (quotation id, version, validity, contact name).",
   "agents": [
    "AG-02"
   ],
   "owner": "Sales Head (DP-13 official templates pending)",
   "required": false,
   "capabilities": [
    "SALES.DRAFT_QUOTATION",
    "SALES.SEND_QUOTATION"
   ],
   "purposes": [],
   "always_include_for": [],
   "includes": [],
   "allowed_tools": [],
   "approval_actions": [
    "AP-QUO-SEND"
   ],
   "model_alias": null,
   "allowed_model_aliases": [],
   "fallback_aliases": [],
   "output_fields": [],
   "templates": 4,
   "references": 0,
   "stats": {
    "executions": {
     "ok": 2
    },
    "last_status": "ok",
    "last_at": "2026-12-07T04:00:00+00:00"
   },
   "enabled": true
  },
  {
   "id": "SKL-SA-06",
   "name": "sales-followup-templates",
   "version": "1.0.0",
   "kind": "template",
   "ai_powered": false,
   "description": "Quotation follow-up drafts for the first and the final scheduled reminder (policy offsets, default T+3 and T+7 business days), written in the customer's thread and sent only by the salesperson.",
   "agents": [
    "AG-02"
   ],
   "owner": "Sales Head",
   "required": false,
   "capabilities": [
    "SALES.FOLLOWUP_DRAFT"
   ],
   "purposes": [],
   "always_include_for": [],
   "includes": [],
   "allowed_tools": [],
   "approval_actions": [],
   "model_alias": null,
   "allowed_model_aliases": [],
   "fallback_aliases": [],
   "output_fields": [],
   "templates": 3,
   "references": 0,
   "stats": {
    "executions": {}
   },
   "enabled": true
  },
  {
   "id": "SKL-SA-07",
   "name": "sales-reply-intent",
   "version": "1.1.0",
   "kind": "instruction",
   "ai_powered": true,
   "description": "Classifies a customer's reply to a sent quotation (accept, negotiate, question, reject, out_of_office, other) and, for a rejection, suggests a lost reason from the SKL-SA-08 taxonomy for a person to confirm.",
   "agents": [
    "AG-02"
   ],
   "owner": "Tech lead",
   "required": false,
   "capabilities": [
    "SALES.MONITOR_MAIL"
   ],
   "purposes": [
    "sales.reply_intent"
   ],
   "always_include_for": [],
   "includes": [
    "SKL-SA-08"
   ],
   "allowed_tools": [],
   "approval_actions": [],
   "model_alias": "fast-model",
   "allowed_model_aliases": [
    "fast-model",
    "standard-model"
   ],
   "fallback_aliases": [
    "standard-model"
   ],
   "output_fields": [
    "intent",
    "lost_reason",
    "competitor",
    "confidence"
   ],
   "templates": 0,
   "references": 0,
   "stats": {
    "executions": {}
   },
   "enabled": true
  },
  {
   "id": "SKL-SA-08",
   "name": "sales-lost-reasons",
   "version": "1.0.0",
   "kind": "reference",
   "ai_powered": false,
   "description": "The lost-reason taxonomy (OQ-21) with definitions. Included into the reply-intent prompt and used to group the lost-opportunity analysis; the code enum must equal this taxonomy.",
   "agents": [
    "AG-02"
   ],
   "owner": "Sales Head",
   "required": false,
   "capabilities": [
    "SALES.LOST_ANALYSIS"
   ],
   "purposes": [],
   "always_include_for": [],
   "includes": [],
   "allowed_tools": [],
   "approval_actions": [],
   "model_alias": null,
   "allowed_model_aliases": [],
   "fallback_aliases": [],
   "output_fields": [],
   "templates": 0,
   "references": 1,
   "stats": {
    "executions": {}
   },
   "enabled": true
  }
 ],
 "tools": [
  {
   "id": "TL-PL-03",
   "name": "mail.thread.get",
   "kind": "llm",
   "effect": "read",
   "classification": "read",
   "agents": [
    "AG-02",
    "AG-04"
   ],
   "timeout_s": 10,
   "retry_attempts": 1,
   "description": "Reads one conversation thread (messages, subject, direction).",
   "inputs": [
    {
     "name": "thread_id",
     "type": "str",
     "required": true
    }
   ],
   "outputs": [
    "thread_id",
    "messages"
   ],
   "model_callable": true,
   "execution_service_only": false,
   "approval_controlled": false,
   "approval_actions": [],
   "external": false,
   "data": [
    "integration"
   ],
   "used_by": [],
   "skills": [],
   "stats": {
    "calls": {}
   },
   "availability": {
    "status": "available",
    "note": null
   }
  },
  {
   "id": "TL-PL-04",
   "name": "mail.messages.send",
   "kind": "exec",
   "effect": "write_external",
   "classification": "action",
   "agents": [
    "AG-02",
    "AG-04"
   ],
   "timeout_s": 30,
   "retry_attempts": 1,
   "description": "Sends one approved email. Only the execution service may call it, after the approval and send-window checks.",
   "inputs": [],
   "outputs": [],
   "model_callable": false,
   "execution_service_only": true,
   "approval_controlled": true,
   "approval_actions": [
    "AP-FUP-SEND",
    "AP-PO-ISSUE",
    "AP-QUO-SEND",
    "AP-RFQ-SEND",
    "AP-SUP-FUP-SEND"
   ],
   "external": true,
   "data": [],
   "used_by": [
    "PRC.SEND_PO",
    "PRC.SEND_RFQ",
    "PRC.SEND_SUPPLIER_FOLLOWUP",
    "SALES.SEND_FOLLOWUP",
    "SALES.SEND_QUOTATION"
   ],
   "skills": [],
   "stats": {
    "calls": {}
   },
   "availability": {
    "status": "available",
    "note": "Mail simulator (no real send); external sending is off"
   }
  },
  {
   "id": "TL-PR-01",
   "name": "suppliers.approved.list",
   "kind": "llm",
   "effect": "read",
   "classification": "read",
   "agents": [
    "AG-04"
   ],
   "timeout_s": 10,
   "retry_attempts": 3,
   "description": "Approved suppliers for an item.",
   "inputs": [
    {
     "name": "item_id",
     "type": "str",
     "required": true
    }
   ],
   "outputs": [
    "item_id",
    "suppliers",
    "flags"
   ],
   "model_callable": true,
   "execution_service_only": false,
   "approval_controlled": false,
   "approval_actions": [],
   "external": false,
   "data": [
    "master_data",
    "procurement"
   ],
   "used_by": [],
   "skills": [],
   "stats": {
    "calls": {}
   },
   "availability": {
    "status": "available",
    "note": null
   }
  },
  {
   "id": "TL-PR-02",
   "name": "suppliers.performance.get",
   "kind": "llm",
   "effect": "read",
   "classification": "read",
   "agents": [
    "AG-04"
   ],
   "timeout_s": 10,
   "retry_attempts": 1,
   "description": "Supplier on-time delivery and quality incidents.",
   "inputs": [
    {
     "name": "supplier_id",
     "type": "str",
     "required": true
    }
   ],
   "outputs": [
    "supplier_id",
    "otd_pct",
    "basis",
    "incidents_12m"
   ],
   "model_callable": true,
   "execution_service_only": false,
   "approval_controlled": false,
   "approval_actions": [],
   "external": false,
   "data": [
    "master_data",
    "procurement"
   ],
   "used_by": [],
   "skills": [],
   "stats": {
    "calls": {}
   },
   "availability": {
    "status": "available",
    "note": null
   }
  },
  {
   "id": "TL-PR-03",
   "name": "purchase.history.get",
   "kind": "llm",
   "effect": "read",
   "classification": "read",
   "agents": [
    "AG-04"
   ],
   "timeout_s": 10,
   "retry_attempts": 1,
   "description": "Last purchase price of an item from a supplier.",
   "inputs": [
    {
     "name": "supplier_id",
     "type": "str",
     "required": true
    },
    {
     "name": "item_id",
     "type": "str",
     "required": true
    }
   ],
   "outputs": [
    "last_po",
    "last_price",
    "date"
   ],
   "model_callable": true,
   "execution_service_only": false,
   "approval_controlled": false,
   "approval_actions": [],
   "external": false,
   "data": [
    "master_data"
   ],
   "used_by": [],
   "skills": [],
   "stats": {
    "calls": {}
   },
   "availability": {
    "status": "available",
    "note": null
   }
  },
  {
   "id": "TL-PR-09",
   "name": "fx.rate.get",
   "kind": "code",
   "effect": "read",
   "classification": "read",
   "agents": [
    "AG-04"
   ],
   "timeout_s": 10,
   "retry_attempts": 1,
   "description": "Dated FX rate for a currency (no rate is never replaced by a guess).",
   "inputs": [
    {
     "name": "currency",
     "type": "str",
     "required": true
    },
    {
     "name": "on",
     "type": "str",
     "required": true
    }
   ],
   "outputs": [
    "currency",
    "rate",
    "date",
    "source"
   ],
   "model_callable": false,
   "execution_service_only": false,
   "approval_controlled": false,
   "approval_actions": [],
   "external": false,
   "data": [
    "master_data"
   ],
   "used_by": [],
   "skills": [],
   "stats": {
    "calls": {}
   },
   "availability": {
    "status": "available",
    "note": null
   }
  },
  {
   "id": "TL-PR-11",
   "name": "suppliers.score",
   "kind": "code",
   "effect": "read",
   "classification": "read",
   "agents": [
    "AG-04"
   ],
   "timeout_s": 10,
   "retry_attempts": 1,
   "description": "Supplier scoring weights from the policy.",
   "inputs": [],
   "outputs": [
    "weights"
   ],
   "model_callable": false,
   "execution_service_only": false,
   "approval_controlled": false,
   "approval_actions": [],
   "external": false,
   "data": [],
   "used_by": [
    "PRC.COMPARE"
   ],
   "skills": [
    "SKL-PR-07"
   ],
   "stats": {
    "calls": {
     "ok": 1
    },
    "last_status": "ok",
    "last_error_code": null,
    "last_at": "2026-12-09T06:15:00+00:00"
   },
   "availability": {
    "status": "available",
    "note": null
   }
  },
  {
   "id": "TL-PR-14",
   "name": "erp.po.create",
   "kind": "exec",
   "effect": "write_external",
   "classification": "action",
   "agents": [
    "AG-04"
   ],
   "timeout_s": 30,
   "retry_attempts": 1,
   "description": "ERP purchase-order creation. Not applicable: no ERP is connected.",
   "inputs": [],
   "outputs": [],
   "model_callable": false,
   "execution_service_only": true,
   "approval_controlled": false,
   "approval_actions": [],
   "external": true,
   "data": [],
   "used_by": [],
   "skills": [],
   "stats": {
    "calls": {}
   },
   "availability": {
    "status": "not_available",
    "note": "ERP is not applicable: no ERP is connected (standalone operation)"
   }
  },
  {
   "id": "TL-SA-01",
   "name": "crm.customer.find",
   "kind": "llm",
   "effect": "read",
   "classification": "read",
   "agents": [
    "AG-02"
   ],
   "timeout_s": 10,
   "retry_attempts": 3,
   "description": "Finds the customer by GSTIN, email, phone or name.",
   "inputs": [
    {
     "name": "gstin",
     "type": "str | None",
     "required": false
    },
    {
     "name": "email",
     "type": "str | None",
     "required": false
    },
    {
     "name": "phone",
     "type": "str | None",
     "required": false
    },
    {
     "name": "name",
     "type": "str | None",
     "required": false
    }
   ],
   "outputs": [
    "customer_id",
    "name",
    "method",
    "confidence"
   ],
   "model_callable": true,
   "execution_service_only": false,
   "approval_controlled": false,
   "approval_actions": [],
   "external": false,
   "data": [
    "master_data"
   ],
   "used_by": [],
   "skills": [],
   "stats": {
    "calls": {}
   },
   "availability": {
    "status": "available",
    "note": null
   }
  },
  {
   "id": "TL-SA-02",
   "name": "crm.customer.history.get",
   "kind": "llm",
   "effect": "read",
   "classification": "read",
   "agents": [
    "AG-02"
   ],
   "timeout_s": 10,
   "retry_attempts": 1,
   "description": "Recent quotations of a customer.",
   "inputs": [
    {
     "name": "customer_id",
     "type": "str",
     "required": true
    }
   ],
   "outputs": [
    "quotations"
   ],
   "model_callable": true,
   "execution_service_only": false,
   "approval_controlled": false,
   "approval_actions": [],
   "external": false,
   "data": [
    "master_data",
    "sales"
   ],
   "used_by": [],
   "skills": [],
   "stats": {
    "calls": {}
   },
   "availability": {
    "status": "available",
    "note": null
   }
  },
  {
   "id": "TL-SA-05",
   "name": "items.search",
   "kind": "llm",
   "effect": "read",
   "classification": "read",
   "agents": [
    "AG-02"
   ],
   "timeout_s": 10,
   "retry_attempts": 1,
   "description": "Matches enquiry text, code or drawing references to an item.",
   "inputs": [
    {
     "name": "text",
     "type": "str",
     "required": true
    },
    {
     "name": "code",
     "type": "str | None",
     "required": false
    },
    {
     "name": "drawing_refs",
     "type": "list[str] | None",
     "required": false
    }
   ],
   "outputs": [
    "item_id",
    "confidence",
    "method"
   ],
   "model_callable": true,
   "execution_service_only": false,
   "approval_controlled": false,
   "approval_actions": [],
   "external": false,
   "data": [
    "master_data"
   ],
   "used_by": [
    "SALES.EXTRACT_ENQUIRY"
   ],
   "skills": [
    "SKL-SA-04"
   ],
   "stats": {
    "calls": {
     "ok": 1
    },
    "last_status": "ok",
    "last_error_code": null,
    "last_at": "2026-12-07T04:00:00+00:00"
   },
   "availability": {
    "status": "available",
    "note": null
   }
  },
  {
   "id": "TL-SA-06",
   "name": "items.get",
   "kind": "llm",
   "effect": "read",
   "classification": "read",
   "agents": [
    "AG-02",
    "AG-04"
   ],
   "timeout_s": 10,
   "retry_attempts": 1,
   "description": "Item description, unit and specification.",
   "inputs": [
    {
     "name": "item_id",
     "type": "str",
     "required": true
    }
   ],
   "outputs": [
    "item_id",
    "description",
    "uom",
    "spec"
   ],
   "model_callable": true,
   "execution_service_only": false,
   "approval_controlled": false,
   "approval_actions": [],
   "external": false,
   "data": [
    "master_data"
   ],
   "used_by": [],
   "skills": [],
   "stats": {
    "calls": {}
   },
   "availability": {
    "status": "available",
    "note": null
   }
  },
  {
   "id": "TL-SA-11",
   "name": "policy.quote_checks.run",
   "kind": "code",
   "effect": "read",
   "classification": "validation",
   "agents": [
    "AG-02"
   ],
   "timeout_s": 10,
   "retry_attempts": 1,
   "description": "Runs the commercial policy checks on a quotation (credit, discount, delivery).",
   "inputs": [
    {
     "name": "quotation_id",
     "type": "str",
     "required": true
    }
   ],
   "outputs": [],
   "model_callable": false,
   "execution_service_only": false,
   "approval_controlled": false,
   "approval_actions": [],
   "external": false,
   "data": [
    "governance",
    "master_data",
    "sales"
   ],
   "used_by": [],
   "skills": [],
   "stats": {
    "calls": {}
   },
   "availability": {
    "status": "available",
    "note": null
   }
  }
 ],
 "workflows": [
  {
   "id": "WF-02",
   "title": "Material shortage to purchase order",
   "summary": "Procurement assistant: from a requisition to RFQ, comparison, selection, purchase order and goods receipt.",
   "owner_agent": "AG-04",
   "first": "suppliers",
   "started_by": [
    {
     "kind": "capability",
     "ref": "PRC.HANDLE_PR",
     "label": "Raise a purchase requisition",
     "agent": "AG-04"
    },
    {
     "kind": "api",
     "ref": "PATCH /api/v1/procurement/requisitions/{pid}",
     "label": "Person edits the requisition",
     "agent": null
    }
   ],
   "steps": [
    {
     "name": "suppliers",
     "label": "Look up suppliers",
     "description": "Approved suppliers for the requisition's item.",
     "kind": "tasks",
     "capabilities": [
      "PRC.SUPPLIER_LOOKUP"
     ],
     "agents": [
      "AG-04"
     ],
     "branches": [
      {
       "kind": "tasks",
       "target": "rfq_draft",
       "timeout": false,
       "label": "When the tasks finish"
      }
     ]
    },
    {
     "name": "rfq_draft",
     "label": "Draft the RFQ",
     "description": "RFQ drafted for the approved suppliers.",
     "kind": "tasks",
     "capabilities": [
      "PRC.DRAFT_RFQ"
     ],
     "agents": [
      "AG-04"
     ],
     "branches": [
      {
       "kind": "tasks",
       "target": "rfq_confirm",
       "timeout": false,
       "label": "When the tasks finish"
      }
     ]
    },
    {
     "name": "rfq_confirm",
     "label": "Confirm suppliers and submit",
     "description": "A purchase executive confirms the supplier list and submits it for approval.",
     "kind": "human",
     "capabilities": [],
     "agents": [],
     "branches": [
      {
       "kind": "human",
       "target": "rfq_approval",
       "key": "rfq.submitted",
       "label": "A person confirms suppliers and submits the RFQ",
       "key_label": "A person confirms suppliers and submits the RFQ",
       "resumed_by": [
        {
         "kind": "api",
         "ref": "POST /api/v1/procurement/rfqs/{rid}/submit-send",
         "label": "Person confirms suppliers and submits the RFQ",
         "agent": null
        }
       ]
      }
     ]
    },
    {
     "name": "rfq_approval",
     "label": "Wait for RFQ approval",
     "description": "AP-RFQ-SEND decided by an authorised person.",
     "kind": "approval",
     "capabilities": [],
     "agents": [],
     "branches": [
      {
       "kind": "approved",
       "target": "rfq_send",
       "label": "RFQ approved"
      },
      {
       "kind": "rejected",
       "target": "rfq_confirm",
       "label": "RFQ rejected: confirm again"
      }
     ],
     "approvals": [
      "AP-RFQ-SEND"
     ]
    },
    {
     "name": "rfq_send",
     "label": "Send the RFQ",
     "description": "The execution service sends the approved RFQ.",
     "kind": "tasks",
     "capabilities": [
      "PRC.SEND_RFQ"
     ],
     "agents": [
      "AG-04"
     ],
     "branches": [
      {
       "kind": "tasks",
       "target": "collect",
       "timeout": false,
       "label": "When the tasks finish"
      }
     ]
    },
    {
     "name": "collect",
     "label": "Collect quotations",
     "description": "A failed send waits for a retry; otherwise quotations are collected until all reply or the due date.",
     "kind": "decision",
     "capabilities": [],
     "agents": [],
     "branches": [
      {
       "kind": "event",
       "target": "compare",
       "key": "rfq.quotes_complete",
       "timeout": true,
       "label": "All replied or due date passed",
       "key_label": "All suppliers replied, collection closed, or due date passed",
       "resumed_by": [
        {
         "kind": "capability",
         "ref": "PRC.EXTRACT_QUOTE",
         "label": "Read a supplier quotation",
         "agent": "AG-04"
        },
        {
         "kind": "api",
         "ref": "POST /api/v1/procurement/rfqs/{rid}/close-collection",
         "label": "Person closes quotation collection",
         "agent": null
        },
        {
         "kind": "job",
         "ref": "JOB-03",
         "label": "JOB-03 RFQ due watcher",
         "agent": null
        }
       ]
      },
      {
       "kind": "human",
       "target": "rfq_send",
       "key": "rfq.retry_send",
       "label": "Send failed: retry",
       "key_label": "A person retries the RFQ send",
       "resumed_by": [
        {
         "kind": "api",
         "ref": "POST /api/v1/procurement/rfqs/{rid}/retry-send",
         "label": "Person retries the RFQ send",
         "agent": null
        }
       ]
      }
     ]
    },
    {
     "name": "compare",
     "label": "Compare quotations",
     "description": "Eligible quotations are scored; quotations held by the SQ-0 guard are never scored.",
     "kind": "tasks",
     "capabilities": [
      "PRC.COMPARE"
     ],
     "agents": [
      "AG-04"
     ],
     "branches": [
      {
       "kind": "tasks",
       "target": "selection",
       "timeout": false,
       "label": "When the tasks finish"
      }
     ]
    },
    {
     "name": "selection",
     "label": "Select a supplier",
     "description": "A person selects; blocked while the customer demand is provisional.",
     "kind": "human",
     "capabilities": [],
     "agents": [],
     "branches": [
      {
       "kind": "human",
       "target": "selection_approval",
       "key": "comparison.selected",
       "label": "A person selects a supplier",
       "key_label": "A person selects a supplier",
       "resumed_by": [
        {
         "kind": "api",
         "ref": "POST /api/v1/procurement/comparisons/{cid}/selection",
         "label": "Person selects a supplier",
         "agent": null
        }
       ]
      }
     ]
    },
    {
     "name": "selection_approval",
     "label": "Wait for selection approval",
     "description": "AP-SUP-SELECT decided by an authorised person.",
     "kind": "approval",
     "capabilities": [],
     "agents": [],
     "branches": [
      {
       "kind": "approved",
       "target": "po_draft",
       "label": "Selection approved"
      },
      {
       "kind": "rejected",
       "target": "selection",
       "label": "Selection rejected: select again"
      }
     ],
     "approvals": [
      "AP-SUP-SELECT"
     ]
    },
    {
     "name": "po_draft",
     "label": "Draft the purchase order",
     "description": "PO lines equal the approved selection.",
     "kind": "tasks",
     "capabilities": [
      "PRC.DRAFT_PO"
     ],
     "agents": [
      "AG-04"
     ],
     "branches": [
      {
       "kind": "tasks",
       "target": "po_approval",
       "timeout": false,
       "label": "When the tasks finish"
      }
     ]
    },
    {
     "name": "po_approval",
     "label": "Wait for PO approval",
     "description": "AP-PO-ISSUE decided by an authorised person.",
     "kind": "approval",
     "capabilities": [],
     "agents": [],
     "branches": [
      {
       "kind": "approved",
       "target": "po_send",
       "label": "PO approved"
      },
      {
       "kind": "rejected",
       "target": "po_revise",
       "label": "PO rejected"
      },
      {
       "kind": "finish",
       "target": null,
       "status": "failed",
       "label": "PO draft failed"
      }
     ],
     "approvals": [
      "AP-PO-ISSUE"
     ]
    },
    {
     "name": "po_revise",
     "label": "Wait for PO revision",
     "description": "After a rejection, the purchase order waits for a revision.",
     "kind": "human",
     "capabilities": [],
     "agents": [],
     "branches": [
      {
       "kind": "human",
       "target": "po_approval_again",
       "key": "po.revised",
       "label": "A person revises the purchase order",
       "key_label": "A person revises the purchase order",
       "resumed_by": []
      }
     ]
    },
    {
     "name": "po_approval_again",
     "label": "Wait for PO re-approval",
     "description": "The revised purchase order needs approval again.",
     "kind": "approval",
     "capabilities": [],
     "agents": [],
     "branches": [
      {
       "kind": "approved",
       "target": "po_send",
       "label": "PO approved"
      },
      {
       "kind": "rejected",
       "target": "po_revise",
       "label": "PO rejected again"
      }
     ],
     "approvals": [
      "AP-PO-ISSUE"
     ]
    },
    {
     "name": "po_send",
     "label": "Send the purchase order",
     "description": "The execution service sends the approved purchase order.",
     "kind": "tasks",
     "capabilities": [
      "PRC.SEND_PO"
     ],
     "agents": [
      "AG-04"
     ],
     "branches": [
      {
       "kind": "tasks",
       "target": "track",
       "timeout": false,
       "label": "When the tasks finish"
      }
     ]
    },
    {
     "name": "track",
     "label": "Track delivery",
     "description": "A failed send waits for a retry; otherwise the workflow waits for goods receipt.",
     "kind": "decision",
     "capabilities": [],
     "agents": [],
     "branches": [
      {
       "kind": "event",
       "target": "done",
       "key": "po.closed",
       "timeout": false,
       "label": "Sent: wait for goods receipt",
       "key_label": "Goods receipt posted for the purchase order",
       "resumed_by": [
        {
         "kind": "event",
         "ref": "grn.posted",
         "label": "Goods receipt posted",
         "agent": null
        }
       ]
      },
      {
       "kind": "human",
       "target": "po_send",
       "key": "po.retry_send",
       "label": "Send failed: retry",
       "key_label": "A person retries the purchase-order send",
       "resumed_by": [
        {
         "kind": "api",
         "ref": "POST /api/v1/procurement/purchase-orders/{pid}/retry-send",
         "label": "Person retries the PO send",
         "agent": null
        }
       ]
      }
     ]
    },
    {
     "name": "done",
     "label": "Goods received",
     "description": "Goods receipt posted; the requisition is closed.",
     "kind": "end",
     "capabilities": [],
     "agents": [],
     "branches": [
      {
       "kind": "finish",
       "target": null,
       "status": "completed",
       "label": "Finished"
      }
     ]
    }
   ],
   "manual_resumes": [
    {
     "from": [
      "rfq_approval"
     ],
     "to": "rfq_approval",
     "wait_kind": "approval",
     "key": null,
     "source": {
      "kind": "api",
      "ref": "POST /api/v1/procurement/rfqs/{rid}/submit-send",
      "label": "Person confirms suppliers and submits the RFQ",
      "agent": null
     }
    },
    {
     "from": [
      "selection_approval"
     ],
     "to": "selection_approval",
     "wait_kind": "approval",
     "key": null,
     "source": {
      "kind": "api",
      "ref": "POST /api/v1/procurement/comparisons/{cid}/selection",
      "label": "Person selects a supplier",
      "agent": null
     }
    }
   ]
  },
  {
   "id": "WF-04",
   "title": "Supplier delay",
   "summary": "Procurement assistant: a late ETA becomes a delay pack, sales notification and follow-up until the material arrives.",
   "owner_agent": "AG-04",
   "first": "pack",
   "started_by": [
    {
     "kind": "capability",
     "ref": "PRC.TRACK_CONFIRM",
     "label": "Track PO confirmation",
     "agent": "AG-04"
    },
    {
     "kind": "api",
     "ref": "POST /api/v1/procurement/purchase-orders/{pid}/confirmation",
     "label": "Person records a supplier confirmation",
     "agent": null
    }
   ],
   "steps": [
    {
     "name": "pack",
     "label": "Prepare the delay pack",
     "description": "Affected materials and orders, supplier follow-up draft, notifications.",
     "kind": "tasks",
     "capabilities": [
      "PRC.DELAY_MANAGE"
     ],
     "agents": [
      "AG-04"
     ],
     "branches": [
      {
       "kind": "tasks",
       "target": "monitor",
       "timeout": false,
       "label": "When the tasks finish"
      }
     ]
    },
    {
     "name": "monitor",
     "label": "Monitor until receipt",
     "description": "Waits until the delayed purchase order is received.",
     "kind": "event",
     "capabilities": [],
     "agents": [],
     "branches": [
      {
       "kind": "event",
       "target": "d_done",
       "key": "po.closed",
       "timeout": false,
       "label": "Goods receipt posted for the purchase order",
       "key_label": "Goods receipt posted for the purchase order",
       "resumed_by": [
        {
         "kind": "event",
         "ref": "grn.posted",
         "label": "Goods receipt posted",
         "agent": null
        }
       ]
      }
     ]
    },
    {
     "name": "d_done",
     "label": "Material received",
     "description": "The delay record is closed.",
     "kind": "end",
     "capabilities": [],
     "agents": [],
     "branches": [
      {
       "kind": "finish",
       "target": null,
       "status": "completed",
       "label": "Finished"
      }
     ]
    }
   ],
   "manual_resumes": []
  },
  {
   "id": "WF-01",
   "title": "Enquiry to quotation to order",
   "summary": "Sales assistant: from a customer enquiry to an approved, sent quotation and the customer's decision.",
   "owner_agent": "AG-02",
   "first": "extract",
   "started_by": [
    {
     "kind": "capability",
     "ref": "SALES.MONITOR_MAIL",
     "label": "Read sales mail",
     "agent": "AG-02"
    },
    {
     "kind": "api",
     "ref": "POST /api/v1/sales/enquiries/{eid}/quote-pack",
     "label": "Person requests the quote pack",
     "agent": null
    }
   ],
   "steps": [
    {
     "name": "extract",
     "label": "Extract enquiry details",
     "description": "Reads the enquiry email and attachments into a structured enquiry.",
     "kind": "tasks",
     "capabilities": [
      "SALES.EXTRACT_ENQUIRY"
     ],
     "agents": [
      "AG-02"
     ],
     "branches": [
      {
       "kind": "tasks",
       "target": "identify",
       "timeout": false,
       "label": "When the tasks finish"
      }
     ]
    },
    {
     "name": "identify",
     "label": "Identify the customer",
     "description": "Matches the customer in master data (GSTIN, email, phone, name).",
     "kind": "tasks",
     "capabilities": [
      "SALES.IDENTIFY_CUSTOMER"
     ],
     "agents": [
      "AG-02"
     ],
     "branches": [
      {
       "kind": "tasks",
       "target": "check_info",
       "timeout": false,
       "label": "When the tasks finish"
      }
     ]
    },
    {
     "name": "check_info",
     "label": "Check required information",
     "description": "Lines need an item and a quantity; otherwise the enquiry waits for a person.",
     "kind": "decision",
     "capabilities": [],
     "agents": [],
     "branches": [
      {
       "kind": "goto",
       "target": "avail",
       "label": "Information complete"
      },
      {
       "kind": "human",
       "target": "check_info",
       "key": "enquiry.updated",
       "label": "No usable line: wait for missing details",
       "key_label": "A person adds the missing enquiry details",
       "resumed_by": [
        {
         "kind": "api",
         "ref": "PATCH /api/v1/sales/enquiries/{eid}",
         "label": "Person edits the enquiry",
         "agent": null
        },
        {
         "kind": "api",
         "ref": "POST /api/v1/sales/enquiries/{eid}/quote-pack",
         "label": "Person requests the quote pack",
         "agent": null
        }
       ]
      }
     ]
    },
    {
     "name": "avail",
     "label": "Check stock availability",
     "description": "Asks the inventory interface for stock and shortage per line.",
     "kind": "tasks",
     "capabilities": [
      "INV.CHECK_AVAILABILITY"
     ],
     "agents": [
      "AG-03"
     ],
     "branches": [
      {
       "kind": "tasks",
       "target": "supply",
       "timeout": true,
       "label": "When the tasks finish"
      }
     ]
    },
    {
     "name": "supply",
     "label": "Check for shortage",
     "description": "Lines with a shortage get a material calculation; others skip it.",
     "kind": "decision",
     "capabilities": [
      "INV.SHORTAGE_CALC"
     ],
     "agents": [
      "AG-03"
     ],
     "branches": [
      {
       "kind": "tasks",
       "target": "supply_options",
       "timeout": true,
       "label": "Stock short: calculate material"
      },
      {
       "kind": "goto",
       "target": "leadtime",
       "label": "Stock available (no shortage)"
      }
     ]
    },
    {
     "name": "supply_options",
     "label": "Find supply options",
     "description": "Asks the procurement assistant for supplier options for short raw material.",
     "kind": "tasks",
     "capabilities": [
      "PRC.SUPPLY_OPTIONS"
     ],
     "agents": [
      "AG-04"
     ],
     "branches": [
      {
       "kind": "tasks",
       "target": "leadtime",
       "timeout": true,
       "label": "Raw material short: supply options"
      },
      {
       "kind": "goto",
       "target": "leadtime",
       "label": "No raw-material shortage"
      }
     ]
    },
    {
     "name": "leadtime",
     "label": "Estimate lead time",
     "description": "Asks the production interface where availability is known; no date is invented.",
     "kind": "tasks",
     "capabilities": [
      "PRD.LEADTIME_ESTIMATE"
     ],
     "agents": [
      "AG-05"
     ],
     "branches": [
      {
       "kind": "tasks",
       "target": "price",
       "timeout": true,
       "label": "When the tasks finish"
      },
      {
       "kind": "goto",
       "target": "price",
       "label": "Next"
      }
     ]
    },
    {
     "name": "price",
     "label": "Price the lines",
     "description": "Asks the finance interface for cost and price per line.",
     "kind": "tasks",
     "capabilities": [
      "FIN.PRICE_QUOTE"
     ],
     "agents": [
      "AG-08"
     ],
     "branches": [
      {
       "kind": "tasks",
       "target": "draft",
       "timeout": true,
       "label": "When the tasks finish"
      },
      {
       "kind": "goto",
       "target": "draft",
       "label": "Next"
      }
     ]
    },
    {
     "name": "draft",
     "label": "Draft the quotation",
     "description": "Builds the quotation; any gaps stay visible.",
     "kind": "tasks",
     "capabilities": [
      "SALES.DRAFT_QUOTATION"
     ],
     "agents": [
      "AG-02"
     ],
     "branches": [
      {
       "kind": "tasks",
       "target": "policy",
       "timeout": false,
       "label": "When the tasks finish"
      }
     ]
    },
    {
     "name": "policy",
     "label": "Run commercial checks",
     "description": "Credit, discount and delivery checks; requests the approval that is needed.",
     "kind": "decision",
     "capabilities": [
      "SALES.SUBMIT_APPROVAL"
     ],
     "agents": [
      "AG-02"
     ],
     "branches": [
      {
       "kind": "tasks",
       "target": "await_approval",
       "timeout": false,
       "label": "When the tasks finish"
      },
      {
       "kind": "finish",
       "target": null,
       "status": "failed",
       "label": "Quotation draft missing: failed"
      }
     ]
    },
    {
     "name": "await_approval",
     "label": "Wait for approval",
     "description": "A person decides. A blocked quotation waits for a person to revise it.",
     "kind": "approval",
     "capabilities": [],
     "agents": [],
     "branches": [
      {
       "kind": "human",
       "target": "policy",
       "key": "quotation.revised",
       "label": "Blocked (credit hold, nothing priced): revise",
       "key_label": "A person revises the quotation (or Finance overrides credit)",
       "resumed_by": [
        {
         "kind": "api",
         "ref": "PATCH /api/v1/sales/quotations/{qid}",
         "label": "Person edits the quotation",
         "agent": null
        },
        {
         "kind": "api",
         "ref": "POST /api/v1/sales/quotations/{qid}/submit",
         "label": "Person submits the quotation",
         "agent": null
        },
        {
         "kind": "api",
         "ref": "POST /api/v1/sales/customers/{cid}/credit-override",
         "label": "Finance overrides the credit hold",
         "agent": null
        }
       ]
      },
      {
       "kind": "approved",
       "target": "after_approval",
       "label": "Approval granted"
      },
      {
       "kind": "rejected",
       "target": "revise_wait",
       "label": "Approval rejected or changes requested"
      }
     ],
     "approvals": [
      "AP-DEL-COMMIT",
      "AP-DISC",
      "AP-QUO-SEND"
     ]
    },
    {
     "name": "after_approval",
     "label": "Route after approval",
     "description": "A send approval goes to sending; a discount or delivery approval returns to the checks.",
     "kind": "decision",
     "capabilities": [],
     "agents": [],
     "branches": [
      {
       "kind": "goto",
       "target": "send",
       "label": "Send approval granted"
      },
      {
       "kind": "goto",
       "target": "policy",
       "label": "Discount or delivery approved: check again"
      }
     ]
    },
    {
     "name": "revise_wait",
     "label": "Wait for revision",
     "description": "After a rejection or change request, a person revises the quotation.",
     "kind": "human",
     "capabilities": [],
     "agents": [],
     "branches": [
      {
       "kind": "human",
       "target": "policy",
       "key": "quotation.revised",
       "label": "Quotation revised",
       "key_label": "A person revises the quotation (or Finance overrides credit)",
       "resumed_by": [
        {
         "kind": "api",
         "ref": "PATCH /api/v1/sales/quotations/{qid}",
         "label": "Person edits the quotation",
         "agent": null
        },
        {
         "kind": "api",
         "ref": "POST /api/v1/sales/quotations/{qid}/submit",
         "label": "Person submits the quotation",
         "agent": null
        },
        {
         "kind": "api",
         "ref": "POST /api/v1/sales/customers/{cid}/credit-override",
         "label": "Finance overrides the credit hold",
         "agent": null
        }
       ]
      }
     ]
    },
    {
     "name": "send",
     "label": "Send the quotation",
     "description": "The execution service sends exactly the approved version.",
     "kind": "tasks",
     "capabilities": [
      "SALES.SEND_QUOTATION"
     ],
     "agents": [
      "AG-02"
     ],
     "branches": [
      {
       "kind": "tasks",
       "target": "after_send",
       "timeout": false,
       "label": "When the tasks finish"
      }
     ]
    },
    {
     "name": "after_send",
     "label": "Check the send",
     "description": "A failed send waits for a retry; otherwise the workflow waits for the customer's decision.",
     "kind": "decision",
     "capabilities": [],
     "agents": [],
     "branches": [
      {
       "kind": "event",
       "target": "closed",
       "key": "opportunity.closed",
       "timeout": false,
       "label": "Sent: wait for order or loss",
       "key_label": "The opportunity is marked won or lost",
       "resumed_by": [
        {
         "kind": "api",
         "ref": "POST /api/v1/sales/opportunities/{oid}/stage",
         "label": "Person marks the opportunity won or lost",
         "agent": null
        }
       ]
      },
      {
       "kind": "human",
       "target": "send",
       "key": "quotation.retry_send",
       "label": "Send failed: retry",
       "key_label": "A person retries the quotation send",
       "resumed_by": [
        {
         "kind": "api",
         "ref": "POST /api/v1/sales/quotations/{qid}/retry-send",
         "label": "Person retries the quotation send",
         "agent": null
        }
       ]
      }
     ]
    },
    {
     "name": "closed",
     "label": "Order won or lost",
     "description": "The opportunity closed as won or lost.",
     "kind": "end",
     "capabilities": [],
     "agents": [],
     "branches": [
      {
       "kind": "finish",
       "target": null,
       "status": "completed",
       "label": "Finished"
      }
     ]
    }
   ],
   "manual_resumes": [
    {
     "from": [
      "await_approval"
     ],
     "to": "policy",
     "wait_kind": "approval",
     "key": null,
     "source": {
      "kind": "api",
      "ref": "PATCH /api/v1/sales/quotations/{qid}",
      "label": "Person edits the quotation",
      "agent": null
     }
    },
    {
     "from": [
      "after_send"
     ],
     "to": "policy",
     "wait_kind": "event",
     "key": "opportunity.closed",
     "source": {
      "kind": "api",
      "ref": "PATCH /api/v1/sales/quotations/{qid}",
      "label": "Person edits the quotation",
      "agent": null
     }
    },
    {
     "from": [
      "await_approval"
     ],
     "to": "policy",
     "wait_kind": "approval",
     "key": null,
     "source": {
      "kind": "api",
      "ref": "POST /api/v1/sales/quotations/{qid}/submit",
      "label": "Person submits the quotation",
      "agent": null
     }
    },
    {
     "from": [
      "after_send"
     ],
     "to": "policy",
     "wait_kind": "event",
     "key": "opportunity.closed",
     "source": {
      "kind": "api",
      "ref": "POST /api/v1/sales/quotations/{qid}/submit",
      "label": "Person submits the quotation",
      "agent": null
     }
    }
   ]
  }
 ],
 "events": [
  {
   "type": "agent.exception",
   "label": "Agent exception",
   "producers": [
    {
     "kind": "platform",
     "ref": "app.platform.runtime.run_task",
     "label": "Task runtime",
     "agent": null
    },
    {
     "kind": "platform",
     "ref": "app.platform.execution.execute_send",
     "label": "Execution service",
     "agent": null
    }
   ],
   "subscribers": []
  },
  {
   "type": "approval.pending",
   "label": "Approval requested",
   "producers": [
    {
     "kind": "platform",
     "ref": "app.platform.approvals.create",
     "label": "Approval engine",
     "agent": null
    }
   ],
   "subscribers": []
  },
  {
   "type": "comparison.ready",
   "label": "Comparison ready",
   "producers": [
    {
     "kind": "capability",
     "ref": "PRC.COMPARE",
     "label": "Compare quotations",
     "agent": "AG-04"
    }
   ],
   "subscribers": []
  },
  {
   "type": "enquiry.created",
   "label": "Enquiry created",
   "producers": [
    {
     "kind": "capability",
     "ref": "SALES.MONITOR_MAIL",
     "label": "Read sales mail",
     "agent": "AG-02"
    }
   ],
   "subscribers": []
  },
  {
   "type": "grn.posted",
   "label": "Goods receipt posted",
   "producers": [
    {
     "kind": "api",
     "ref": "POST /api/v1/procurement/purchase-orders/{pid}/grn",
     "label": "Stores records the goods receipt",
     "agent": "AG-03"
    }
   ],
   "subscribers": [
    {
     "name": "grn_closes_po",
     "summary": "",
     "enqueues": [],
     "signals": [
      "po.closed"
     ],
     "notifications": []
    }
   ]
  },
  {
   "type": "mail.received",
   "label": "Email received",
   "producers": [
    {
     "kind": "platform",
     "ref": "app.platform.mail.ingest",
     "label": "Mail intake (mailbox or simulator)",
     "agent": null
    }
   ],
   "subscribers": [
    {
     "name": "route_mail",
     "summary": "",
     "enqueues": [
      "PRC.MONITOR_MAIL",
      "SALES.MONITOR_MAIL"
     ],
     "signals": [],
     "notifications": []
    }
   ]
  },
  {
   "type": "opportunity.lost",
   "label": "Opportunity lost",
   "producers": [
    {
     "kind": "api",
     "ref": "POST /api/v1/sales/opportunities/{oid}/stage",
     "label": "Person marks the opportunity won or lost",
     "agent": "AG-02"
    }
   ],
   "subscribers": []
  },
  {
   "type": "order.confirmed",
   "label": "Customer order confirmed",
   "producers": [
    {
     "kind": "api",
     "ref": "POST /api/v1/sales/opportunities/{oid}/stage",
     "label": "Person marks the opportunity won or lost",
     "agent": "AG-02"
    }
   ],
   "subscribers": [
    {
     "name": "confirm_demand",
     "summary": "OQ-12: confirmed order turns provisional material demand into confirmed demand; unlocks selection/PO.",
     "enqueues": [],
     "signals": [
      "demand.confirmed"
     ],
     "notifications": [
      {
       "kind": "demand_confirmed",
       "audience": [
        "purchase_manager"
       ]
      }
     ]
    }
   ]
  },
  {
   "type": "po.confirmed",
   "label": "Purchase order confirmed",
   "producers": [
    {
     "kind": "capability",
     "ref": "PRC.TRACK_CONFIRM",
     "label": "Track PO confirmation",
     "agent": "AG-04"
    },
    {
     "kind": "api",
     "ref": "POST /api/v1/procurement/purchase-orders/{pid}/confirmation",
     "label": "Person records a supplier confirmation",
     "agent": "AG-04"
    }
   ],
   "subscribers": []
  },
  {
   "type": "po.eta_changed",
   "label": "Supplier ETA changed",
   "producers": [
    {
     "kind": "capability",
     "ref": "PRC.TRACK_CONFIRM",
     "label": "Track PO confirmation",
     "agent": "AG-04"
    }
   ],
   "subscribers": []
  },
  {
   "type": "po.sent",
   "label": "Purchase order sent",
   "producers": [
    {
     "kind": "capability",
     "ref": "PRC.SEND_PO",
     "label": "Send the approved PO",
     "agent": "AG-04"
    }
   ],
   "subscribers": []
  },
  {
   "type": "quotation.sent",
   "label": "Quotation sent",
   "producers": [
    {
     "kind": "capability",
     "ref": "SALES.SEND_QUOTATION",
     "label": "Send the approved quotation",
     "agent": "AG-02"
    }
   ],
   "subscribers": []
  },
  {
   "type": "rfq.sent",
   "label": "RFQ sent",
   "producers": [
    {
     "kind": "capability",
     "ref": "PRC.SEND_RFQ",
     "label": "Send the approved RFQ",
     "agent": "AG-04"
    }
   ],
   "subscribers": []
  },
  {
   "type": "shortage.identified",
   "label": "Material shortage identified",
   "producers": [
    {
     "kind": "capability",
     "ref": "INV.SHORTAGE_CALC",
     "label": "Calculate material shortage",
     "agent": "AG-03"
    }
   ],
   "subscribers": [
    {
     "name": "shortage_to_procurement",
     "summary": "AG-03 -> AG-04 contract: PRC.HANDLE_PR with item, qty, need_by, reason, calculation (AG-03 §9).",
     "enqueues": [
      "PRC.HANDLE_PR"
     ],
     "signals": [],
     "notifications": []
    }
   ]
  },
  {
   "type": "supplier.quote.received",
   "label": "Supplier quotation received",
   "producers": [
    {
     "kind": "capability",
     "ref": "PRC.EXTRACT_QUOTE",
     "label": "Read a supplier quotation",
     "agent": "AG-04"
    }
   ],
   "subscribers": []
  },
  {
   "type": "workflow.finished",
   "label": "Workflow finished",
   "producers": [
    {
     "kind": "platform",
     "ref": "app.platform.workflow.advance",
     "label": "Workflow engine",
     "agent": null
    }
   ],
   "subscribers": []
  }
 ],
 "signals": {
  "comparison.selected": [
   {
    "kind": "api",
    "ref": "POST /api/v1/procurement/comparisons/{cid}/selection",
    "label": "Person selects a supplier",
    "agent": null
   }
  ],
  "demand.confirmed": [
   {
    "kind": "event",
    "ref": "order.confirmed",
    "label": "Customer order confirmed",
    "agent": null
   }
  ],
  "enquiry.updated": [
   {
    "kind": "api",
    "ref": "PATCH /api/v1/sales/enquiries/{eid}",
    "label": "Person edits the enquiry",
    "agent": null
   },
   {
    "kind": "api",
    "ref": "POST /api/v1/sales/enquiries/{eid}/quote-pack",
    "label": "Person requests the quote pack",
    "agent": null
   }
  ],
  "opportunity.closed": [
   {
    "kind": "api",
    "ref": "POST /api/v1/sales/opportunities/{oid}/stage",
    "label": "Person marks the opportunity won or lost",
    "agent": null
   }
  ],
  "po.closed": [
   {
    "kind": "event",
    "ref": "grn.posted",
    "label": "Goods receipt posted",
    "agent": null
   }
  ],
  "po.retry_send": [
   {
    "kind": "api",
    "ref": "POST /api/v1/procurement/purchase-orders/{pid}/retry-send",
    "label": "Person retries the PO send",
    "agent": null
   }
  ],
  "quotation.retry_send": [
   {
    "kind": "api",
    "ref": "POST /api/v1/sales/quotations/{qid}/retry-send",
    "label": "Person retries the quotation send",
    "agent": null
   }
  ],
  "quotation.revised": [
   {
    "kind": "api",
    "ref": "PATCH /api/v1/sales/quotations/{qid}",
    "label": "Person edits the quotation",
    "agent": null
   },
   {
    "kind": "api",
    "ref": "POST /api/v1/sales/quotations/{qid}/submit",
    "label": "Person submits the quotation",
    "agent": null
   },
   {
    "kind": "api",
    "ref": "POST /api/v1/sales/customers/{cid}/credit-override",
    "label": "Finance overrides the credit hold",
    "agent": null
   }
  ],
  "rfq.quotes_complete": [
   {
    "kind": "capability",
    "ref": "PRC.EXTRACT_QUOTE",
    "label": "Read a supplier quotation",
    "agent": "AG-04"
   },
   {
    "kind": "api",
    "ref": "POST /api/v1/procurement/rfqs/{rid}/close-collection",
    "label": "Person closes quotation collection",
    "agent": null
   },
   {
    "kind": "job",
    "ref": "JOB-03",
    "label": "JOB-03 RFQ due watcher",
    "agent": null
   }
  ],
  "rfq.retry_send": [
   {
    "kind": "api",
    "ref": "POST /api/v1/procurement/rfqs/{rid}/retry-send",
    "label": "Person retries the RFQ send",
    "agent": null
   }
  ],
  "rfq.submitted": [
   {
    "kind": "api",
    "ref": "POST /api/v1/procurement/rfqs/{rid}/submit-send",
    "label": "Person confirms suppliers and submits the RFQ",
    "agent": null
   }
  ]
 },
 "approvals": [
  {
   "action": "AP-DEL-COMMIT",
   "label": "Delivery commitment",
   "requested_by": [
    {
     "kind": "capability",
     "ref": "SALES.SUBMIT_APPROVAL",
     "label": "Commercial checks and approval request",
     "agent": "AG-02"
    }
   ],
   "gates": [
    {
     "kind": "workflow_step",
     "ref": "WF-01:await_approval",
     "label": "WF-01 · Wait for approval",
     "agent": null
    }
   ],
   "roles": {
    "B1": [
     [
      "sales_head"
     ]
    ],
    "B2": [
     [
      "sales_head"
     ]
    ],
    "B3": [
     [
      "management"
     ]
    ]
   }
  },
  {
   "action": "AP-DISC",
   "label": "Discount outside policy",
   "requested_by": [
    {
     "kind": "capability",
     "ref": "SALES.SUBMIT_APPROVAL",
     "label": "Commercial checks and approval request",
     "agent": "AG-02"
    }
   ],
   "gates": [
    {
     "kind": "workflow_step",
     "ref": "WF-01:await_approval",
     "label": "WF-01 · Wait for approval",
     "agent": null
    }
   ],
   "roles": {
    "B1": [
     [
      "sales_head"
     ]
    ],
    "B2": [
     [
      "sales_head"
     ]
    ],
    "B3": [
     [
      "management"
     ]
    ]
   }
  },
  {
   "action": "AP-FUP-SEND",
   "label": "Send quotation follow-up",
   "requested_by": [
    {
     "kind": "api",
     "ref": "POST /api/v1/sales/followups/{fid}/request-approval",
     "label": "Person requests follow-up approval",
     "agent": null
    }
   ],
   "gates": [
    {
     "kind": "capability",
     "ref": "SALES.SEND_FOLLOWUP",
     "label": "Send an approved follow-up",
     "agent": "AG-02"
    }
   ],
   "roles": {
    "communication": [
     [
      "sales_head"
     ]
    ]
   }
  },
  {
   "action": "AP-PO-ISSUE",
   "label": "Issue purchase order",
   "requested_by": [
    {
     "kind": "capability",
     "ref": "PRC.DRAFT_PO",
     "label": "Draft the purchase order",
     "agent": "AG-04"
    }
   ],
   "gates": [
    {
     "kind": "capability",
     "ref": "PRC.SEND_PO",
     "label": "Send the approved PO",
     "agent": "AG-04"
    },
    {
     "kind": "workflow_step",
     "ref": "WF-02:po_approval",
     "label": "WF-02 · Wait for PO approval",
     "agent": null
    },
    {
     "kind": "workflow_step",
     "ref": "WF-02:po_approval_again",
     "label": "WF-02 · Wait for PO re-approval",
     "agent": null
    }
   ],
   "roles": {
    "B1": [
     [
      "purchase_exec",
      "purchase_manager"
     ]
    ],
    "B2": [
     [
      "purchase_manager"
     ]
    ],
    "B3": [
     [
      "purchase_manager"
     ],
     [
      "finance"
     ]
    ]
   }
  },
  {
   "action": "AP-QUO-SEND",
   "label": "Send quotation to the customer",
   "requested_by": [
    {
     "kind": "capability",
     "ref": "SALES.SUBMIT_APPROVAL",
     "label": "Commercial checks and approval request",
     "agent": "AG-02"
    }
   ],
   "gates": [
    {
     "kind": "capability",
     "ref": "SALES.SEND_QUOTATION",
     "label": "Send the approved quotation",
     "agent": "AG-02"
    },
    {
     "kind": "workflow_step",
     "ref": "WF-01:await_approval",
     "label": "WF-01 · Wait for approval",
     "agent": null
    }
   ],
   "roles": {
    "B1": [
     [
      "sales_exec",
      "sales_head"
     ]
    ],
    "B2": [
     [
      "sales_head"
     ]
    ],
    "B3": [
     [
      "management"
     ]
    ]
   }
  },
  {
   "action": "AP-RFQ-SEND",
   "label": "Send RFQ to suppliers",
   "requested_by": [
    {
     "kind": "api",
     "ref": "POST /api/v1/procurement/rfqs/{rid}/submit-send",
     "label": "Person confirms suppliers and submits the RFQ",
     "agent": null
    }
   ],
   "gates": [
    {
     "kind": "capability",
     "ref": "PRC.SEND_RFQ",
     "label": "Send the approved RFQ",
     "agent": "AG-04"
    },
    {
     "kind": "workflow_step",
     "ref": "WF-02:rfq_approval",
     "label": "WF-02 · Wait for RFQ approval",
     "agent": null
    }
   ],
   "roles": {
    "B1": [
     [
      "purchase_exec",
      "purchase_manager"
     ]
    ],
    "B2": [
     [
      "purchase_manager"
     ]
    ],
    "B3": [
     [
      "purchase_manager"
     ]
    ]
   }
  },
  {
   "action": "AP-SUP-FUP-SEND",
   "label": "Send supplier follow-up",
   "requested_by": [
    {
     "kind": "capability",
     "ref": "PRC.REMIND_SUPPLIER",
     "label": "Draft supplier reminders",
     "agent": "AG-04"
    },
    {
     "kind": "capability",
     "ref": "PRC.DELAY_MANAGE",
     "label": "Prepare the delay pack",
     "agent": "AG-04"
    },
    {
     "kind": "api",
     "ref": "POST /api/v1/procurement/supplier-followups/{sid}/request-approval",
     "label": "Person requests supplier follow-up approval",
     "agent": null
    }
   ],
   "gates": [
    {
     "kind": "capability",
     "ref": "PRC.SEND_SUPPLIER_FOLLOWUP",
     "label": "Send an approved supplier follow-up",
     "agent": "AG-04"
    }
   ],
   "roles": {
    "communication": [
     [
      "purchase_exec",
      "purchase_manager"
     ]
    ]
   }
  },
  {
   "action": "AP-SUP-SELECT",
   "label": "Supplier selection",
   "requested_by": [
    {
     "kind": "api",
     "ref": "POST /api/v1/procurement/comparisons/{cid}/selection",
     "label": "Person selects a supplier",
     "agent": null
    }
   ],
   "gates": [
    {
     "kind": "capability",
     "ref": "PRC.DRAFT_PO",
     "label": "Draft the purchase order",
     "agent": "AG-04"
    },
    {
     "kind": "workflow_step",
     "ref": "WF-02:selection_approval",
     "label": "WF-02 · Wait for selection approval",
     "agent": null
    }
   ],
   "roles": {
    "B1": [
     [
      "purchase_manager"
     ]
    ],
    "B2": [
     [
      "purchase_manager"
     ]
    ],
    "B3": [
     [
      "purchase_manager"
     ],
     [
      "finance"
     ]
    ]
   }
  }
 ],
 "jobs": [
  {
   "id": "JOB-01",
   "name": "mail poll (Outlook)",
   "every_s": 60,
   "at_ist": null,
   "enqueues": [],
   "signals": []
  },
  {
   "id": "JOB-02",
   "name": "follow-ups due",
   "every_s": 900,
   "at_ist": null,
   "enqueues": [
    "SALES.FOLLOWUP_DRAFT"
   ],
   "signals": []
  },
  {
   "id": "JOB-03",
   "name": "RFQ due watcher",
   "every_s": 3600,
   "at_ist": null,
   "enqueues": [
    "PRC.REMIND_SUPPLIER"
   ],
   "signals": [
    "rfq.quotes_complete"
   ]
  },
  {
   "id": "JOB-04",
   "name": "PO ETA check",
   "every_s": null,
   "at_ist": [
    7,
    0
   ],
   "enqueues": [],
   "signals": []
  },
  {
   "id": "JOB-05",
   "name": "approval expiry and SLA watcher",
   "every_s": 300,
   "at_ist": null,
   "enqueues": [],
   "signals": []
  },
  {
   "id": "JOB-06",
   "name": "daily pipeline",
   "every_s": null,
   "at_ist": [
    8,
    0
   ],
   "enqueues": [
    "SALES.REPORT_PIPELINE"
   ],
   "signals": []
  },
  {
   "id": "JOB-07",
   "name": "pending RFQ/PO report",
   "every_s": null,
   "at_ist": [
    8,
    0
   ],
   "enqueues": [
    "PRC.REPORT_DAILY"
   ],
   "signals": []
  },
  {
   "id": "JOB-08",
   "name": "daily activity summaries AG-02 + AG-04 (P-02 §10)",
   "every_s": null,
   "at_ist": [
    19,
    0
   ],
   "enqueues": [],
   "signals": []
  },
  {
   "id": "JOB-10",
   "name": "quote validity expiry",
   "every_s": null,
   "at_ist": [
    0,
    30
   ],
   "enqueues": [],
   "signals": []
  },
  {
   "id": "JOB-11",
   "name": "supplier performance",
   "every_s": null,
   "at_ist": [
    1,
    0
   ],
   "enqueues": [],
   "signals": []
  },
  {
   "id": "JOB-12",
   "name": "lease recovery / peer timeouts",
   "every_s": 60,
   "at_ist": null,
   "enqueues": [],
   "signals": []
  },
  {
   "id": "JOB-13",
   "name": "retention",
   "every_s": null,
   "at_ist": [
    2,
    0
   ],
   "enqueues": [],
   "signals": []
  },
  {
   "id": "JOB-14",
   "name": "scheduled policy activation (S-5)",
   "every_s": 60,
   "at_ist": null,
   "enqueues": [],
   "signals": []
  },
  {
   "id": "JOB-15",
   "name": "audit chain verification",
   "every_s": null,
   "at_ist": [
    3,
    0
   ],
   "enqueues": [],
   "signals": []
  }
 ],
 "schemas": {
  "master_data": "Master data",
  "sales": "Sales records",
  "procurement": "Procurement records",
  "governance": "Approvals and policies",
  "agent_runtime": "Agent runtime records",
  "integration": "Mail and integration records",
  "platform": "Notifications and documents",
  "identity": "Users",
  "audit": "Audit log"
 },
 "environment": {
  "app_env": "test",
  "standalone": false,
  "llm_mode": "mock",
  "llm_runtime": "langchain",
  "mail_mode": "simulator",
  "outlook_enabled": false,
  "external_send_allowed": false,
  "erp": "fixture"
 },
 "outcomes": {
  "SALES.SUBMIT_APPROVAL": [
   {
    "when": "Blocked: no recipient, nothing priced, or credit hold",
    "then": "Stops for a person (Finance override for credit)",
    "evidence": "credit_hold"
   },
   {
    "when": "Discount or delivery commitment outside policy",
    "then": "Opens AP-DISC or AP-DEL-COMMIT first",
    "evidence": "AP-DISC"
   },
   {
    "when": "Checks pass",
    "then": "Opens AP-QUO-SEND",
    "evidence": "AP-QUO-SEND"
   }
  ],
  "PRC.EXTRACT_QUOTE": [
   {
    "when": "Quotation eligible",
    "then": "Accepted for comparison",
    "evidence": "accepted_for_comparison"
   },
   {
    "when": "Held by the SQ-0 guard, conflicting totals or missing information",
    "then": "Evidence-based review in the purchase queue",
    "evidence": "quote_review"
   },
   {
    "when": "Document cannot be read",
    "then": "Parse failure goes to the purchase queue, never skipped",
    "evidence": "parse_failed"
   },
   {
    "when": "All suppliers replied",
    "then": "Signals that quotation collection is complete",
    "evidence": "rfq.quotes_complete"
   }
  ],
  "PRC.HANDLE_PR": [
   {
    "when": "Requisition valid",
    "then": "Starts WF-02 (shortage to purchase order)",
    "evidence": "WF-02"
   },
   {
    "when": "Information missing",
    "then": "Purchase Executive notified to complete it",
    "evidence": "pr_needs_info"
   }
  ],
  "PRC.TRACK_CONFIRM": [
   {
    "when": "ETA later than the committed date",
    "then": "Starts WF-04 (supplier delay)",
    "evidence": "WF-04"
   },
   {
    "when": "Supplier confirms",
    "then": "PO confirmed",
    "evidence": "po.confirmed"
   }
  ],
  "PRC.DELAY_MANAGE": [
   {
    "when": "Delayed material feeds a customer order",
    "then": "Sales owner notified of the supplier delay",
    "evidence": "supply_delay"
   }
  ],
  "SALES.MONITOR_MAIL": [
   {
    "when": "New customer enquiry",
    "then": "Opens an enquiry and starts WF-01",
    "evidence": "WF-01"
   },
   {
    "when": "Complaint",
    "then": "Sales Head notified",
    "evidence": "complaint"
   }
  ]
 },
 "cross_agent": {
  "XWF-01": {
   "title": "Chapter 13: Sales and Procurement",
   "summary": "A customer enquiry whose stock is short: the sales assistant quotes while the procurement assistant buys the missing material. They are connected only through queued peer requests and domain events."
  }
 }
};

export const FLOW_EXECUTIONS: Record<string, FlowExecution> = {
 "WF-2026-0003": {
  "focus": {
   "kind": "workflow",
   "id": "WF-2026-0003",
   "task": null
  },
  "trace_id": "2c8a4ea1f4ff1a03a3e750111185a0d9",
  "workflow": {
   "id": "WF-2026-0003",
   "definition": "WF-04",
   "status": "waiting",
   "current_step": "monitor",
   "wait_kind": "event",
   "wait_key": "po.closed:PO-2026-0412",
   "parent_workflow_id": null,
   "entity_type": "delay_record",
   "entity_id": "DLY-2026-0001",
   "trace_id": "2c8a4ea1f4ff1a03a3e750111185a0d9",
   "created_at": "2026-12-14T05:30:00+00:00",
   "updated_at": "2026-12-14T05:30:00+00:00",
   "log": [
    {
     "step": "pack",
     "outcome": "waiting_tasks",
     "detail": [
      "TSK-2026-0000029"
     ],
     "at": "2026-12-14T05:30:00+00:00"
    },
    {
     "step": "monitor",
     "outcome": "waiting_event",
     "detail": "po.closed:PO-2026-0412",
     "at": "2026-12-14T05:30:00+00:00"
    }
   ]
  },
  "tasks": [
   {
    "id": "TSK-2026-0000029",
    "agent_id": "AG-04",
    "capability": "PRC.DELAY_MANAGE",
    "status": "completed",
    "workflow_id": "WF-2026-0003",
    "workflow_step": "pack",
    "parent_task_id": null,
    "requested_by": "AG-04",
    "attempts": 1,
    "max_attempts": 3,
    "created_at": "2026-12-14T05:30:00+00:00",
    "started_at": "2026-12-14T05:30:00+00:00",
    "finished_at": "2026-12-14T05:30:00+00:00",
    "error": null,
    "llm": null,
    "tool_calls": [],
    "skills": [
     {
      "skill_id": "SKL-PR-08",
      "version": "1.1.0",
      "status": "ok",
      "error_code": null,
      "model": null,
      "llm_calls": 0,
      "tools_invoked": [],
      "tools_denied": [],
      "duration_ms": 5,
      "at": "2026-12-14T05:30:00+00:00"
     }
    ]
   }
  ],
  "related_workflows": [],
  "related_tasks": [
   {
    "id": "TSK-2026-0000027",
    "agent_id": "AG-04",
    "capability": "PRC.MONITOR_MAIL",
    "status": "completed",
    "workflow_id": null,
    "workflow_step": null,
    "parent_task_id": null,
    "requested_by": "platform",
    "attempts": 1,
    "max_attempts": 3,
    "created_at": "2026-12-14T05:30:00+00:00",
    "started_at": "2026-12-14T05:30:00+00:00",
    "finished_at": "2026-12-14T05:30:00+00:00",
    "error": null
   },
   {
    "id": "TSK-2026-0000028",
    "agent_id": "AG-04",
    "capability": "PRC.TRACK_CONFIRM",
    "status": "completed",
    "workflow_id": null,
    "workflow_step": null,
    "parent_task_id": null,
    "requested_by": "AG-04",
    "attempts": 1,
    "max_attempts": 3,
    "created_at": "2026-12-14T05:30:00+00:00",
    "started_at": "2026-12-14T05:30:00+00:00",
    "finished_at": "2026-12-14T05:30:00+00:00",
    "error": null
   }
  ],
  "approvals": [
   {
    "id": "APR-2026-0305",
    "action": "AP-SUP-FUP-SEND",
    "label": "Send supplier follow-up",
    "status": "approved",
    "band": null,
    "stage": 0,
    "stages": 1,
    "artifact_type": "supplier_followup",
    "artifact_id": "SFU-2026-0001",
    "artifact_version": 1,
    "workflow_id": null,
    "execution_status": "executed",
    "created_at": "2026-12-14T05:30:00+00:00",
    "decided_at": "2026-12-14T05:30:00+00:00"
   }
  ],
  "events": [
   {
    "id": "EVT-2026-0000026",
    "type": "mail.received",
    "label": "Email received",
    "producer": "platform",
    "occurred_at": "2026-12-14T05:30:00+00:00",
    "workflow_id": null,
    "entity_type": "mail_message",
    "entity_id": "MSG-2026-000011",
    "data_mode": "live",
    "dispatched": true,
    "dead_letter": false
   },
   {
    "id": "EVT-2026-0000027",
    "type": "po.eta_changed",
    "label": "Supplier ETA changed",
    "producer": "AG-04",
    "occurred_at": "2026-12-14T05:30:00+00:00",
    "workflow_id": null,
    "entity_type": "purchase_order",
    "entity_id": "PO-2026-0412",
    "data_mode": "live",
    "dispatched": true,
    "dead_letter": false
   },
   {
    "id": "EVT-2026-0000028",
    "type": "approval.pending",
    "label": "Approval requested",
    "producer": "AG-04",
    "occurred_at": "2026-12-14T05:30:00+00:00",
    "workflow_id": null,
    "entity_type": "approval",
    "entity_id": "APR-2026-0305",
    "data_mode": "live",
    "dispatched": true,
    "dead_letter": false
   }
  ]
 },
 "WF-2026-0002": {
  "focus": {
   "kind": "workflow",
   "id": "WF-2026-0002",
   "task": null
  },
  "trace_id": "539ca8cc56acd5cb12fd1d850470b909",
  "workflow": {
   "id": "WF-2026-0002",
   "definition": "WF-02",
   "status": "waiting",
   "current_step": "track",
   "wait_kind": "event",
   "wait_key": "po.closed:PO-2026-0412",
   "parent_workflow_id": null,
   "entity_type": "purchase_requisition",
   "entity_id": "PR-2026-0087",
   "trace_id": "539ca8cc56acd5cb12fd1d850470b909",
   "created_at": "2026-12-07T04:00:00+00:00",
   "updated_at": "2026-12-10T04:30:00+00:00",
   "log": [
    {
     "step": "suppliers",
     "outcome": "waiting_tasks",
     "detail": [
      "TSK-2026-0000009"
     ],
     "at": "2026-12-07T04:00:00+00:00"
    },
    {
     "step": "rfq_draft",
     "outcome": "waiting_tasks",
     "detail": [
      "TSK-2026-0000010"
     ],
     "at": "2026-12-07T04:00:00+00:00"
    },
    {
     "step": "rfq_confirm",
     "outcome": "waiting_human",
     "detail": "rfq.submitted:RFQ-2026-0121",
     "at": "2026-12-07T04:00:00+00:00"
    },
    {
     "step": "rfq_approval",
     "outcome": "waiting_approval",
     "detail": "APR-2026-0302",
     "at": "2026-12-07T04:00:00+00:00"
    },
    {
     "step": "rfq_send",
     "outcome": "waiting_tasks",
     "detail": [
      "TSK-2026-0000015"
     ],
     "at": "2026-12-07T04:00:00+00:00"
    },
    {
     "step": "collect",
     "outcome": "waiting_event",
     "detail": "rfq.quotes_complete:RFQ-2026-0121",
     "at": "2026-12-07T04:00:00+00:00"
    },
    {
     "step": "compare",
     "outcome": "waiting_tasks",
     "detail": [
      "TSK-2026-0000022"
     ],
     "at": "2026-12-09T06:15:00+00:00"
    },
    {
     "step": "selection",
     "outcome": "waiting_human",
     "detail": "comparison.selected:CMP-2026-0061",
     "at": "2026-12-09T06:15:00+00:00"
    },
    {
     "step": "selection_approval",
     "outcome": "waiting_approval",
     "detail": "APR-2026-0303",
     "at": "2026-12-10T04:30:00+00:00"
    },
    {
     "step": "po_draft",
     "outcome": "waiting_tasks",
     "detail": [
      "TSK-2026-0000023"
     ],
     "at": "2026-12-10T04:30:00+00:00"
    },
    {
     "step": "po_approval",
     "outcome": "waiting_approval",
     "detail": "APR-2026-0304",
     "at": "2026-12-10T04:30:00+00:00"
    },
    {
     "step": "po_send",
     "outcome": "waiting_tasks",
     "detail": [
      "TSK-2026-0000024"
     ],
     "at": "2026-12-10T04:30:00+00:00"
    },
    {
     "step": "track",
     "outcome": "waiting_event",
     "detail": "po.closed:PO-2026-0412",
     "at": "2026-12-10T04:30:00+00:00"
    }
   ]
  },
  "tasks": [
   {
    "id": "TSK-2026-0000009",
    "agent_id": "AG-04",
    "capability": "PRC.SUPPLIER_LOOKUP",
    "status": "completed",
    "workflow_id": "WF-2026-0002",
    "workflow_step": "suppliers",
    "parent_task_id": null,
    "requested_by": "AG-04",
    "attempts": 1,
    "max_attempts": 3,
    "created_at": "2026-12-07T04:00:00+00:00",
    "started_at": "2026-12-07T04:00:00+00:00",
    "finished_at": "2026-12-07T04:00:00+00:00",
    "error": null,
    "llm": null,
    "tool_calls": [],
    "skills": []
   },
   {
    "id": "TSK-2026-0000010",
    "agent_id": "AG-04",
    "capability": "PRC.DRAFT_RFQ",
    "status": "completed",
    "workflow_id": "WF-2026-0002",
    "workflow_step": "rfq_draft",
    "parent_task_id": null,
    "requested_by": "AG-04",
    "attempts": 1,
    "max_attempts": 3,
    "created_at": "2026-12-07T04:00:00+00:00",
    "started_at": "2026-12-07T04:00:00+00:00",
    "finished_at": "2026-12-07T04:00:00+00:00",
    "error": null,
    "llm": null,
    "tool_calls": [],
    "skills": [
     {
      "skill_id": "SKL-PR-04",
      "version": "1.0.0",
      "status": "ok",
      "error_code": null,
      "model": null,
      "llm_calls": 0,
      "tools_invoked": [],
      "tools_denied": [],
      "duration_ms": 20,
      "at": "2026-12-07T04:00:00+00:00"
     }
    ]
   },
   {
    "id": "TSK-2026-0000015",
    "agent_id": "AG-04",
    "capability": "PRC.SEND_RFQ",
    "status": "completed",
    "workflow_id": "WF-2026-0002",
    "workflow_step": "rfq_send",
    "parent_task_id": null,
    "requested_by": "AG-04",
    "attempts": 1,
    "max_attempts": 3,
    "created_at": "2026-12-07T04:00:00+00:00",
    "started_at": "2026-12-07T04:00:00+00:00",
    "finished_at": "2026-12-07T04:00:00+00:00",
    "error": null,
    "llm": null,
    "tool_calls": [],
    "skills": []
   },
   {
    "id": "TSK-2026-0000022",
    "agent_id": "AG-04",
    "capability": "PRC.COMPARE",
    "status": "completed",
    "workflow_id": "WF-2026-0002",
    "workflow_step": "compare",
    "parent_task_id": null,
    "requested_by": "AG-04",
    "attempts": 1,
    "max_attempts": 3,
    "created_at": "2026-12-09T06:15:00+00:00",
    "started_at": "2026-12-09T06:15:00+00:00",
    "finished_at": "2026-12-09T06:15:00+00:00",
    "error": null,
    "llm": null,
    "tool_calls": [
     {
      "tool_id": "TL-PR-11",
      "tool_name": "suppliers.score",
      "status": "ok",
      "error_code": null,
      "attempts": 1,
      "latency_ms": 1,
      "at": "2026-12-09T06:15:00+00:00"
     }
    ],
    "skills": [
     {
      "skill_id": "SKL-PR-07",
      "version": "1.0.0",
      "status": "ok",
      "error_code": null,
      "model": null,
      "llm_calls": 0,
      "tools_invoked": [
       "TL-PR-11"
      ],
      "tools_denied": [],
      "duration_ms": 5,
      "at": "2026-12-09T06:15:00+00:00"
     }
    ]
   },
   {
    "id": "TSK-2026-0000023",
    "agent_id": "AG-04",
    "capability": "PRC.DRAFT_PO",
    "status": "waiting_approval",
    "workflow_id": "WF-2026-0002",
    "workflow_step": "po_draft",
    "parent_task_id": null,
    "requested_by": "AG-04",
    "attempts": 1,
    "max_attempts": 3,
    "created_at": "2026-12-10T04:30:00+00:00",
    "started_at": "2026-12-10T04:30:00+00:00",
    "finished_at": "2026-12-10T04:30:00+00:00",
    "error": null,
    "llm": null,
    "tool_calls": [],
    "skills": []
   },
   {
    "id": "TSK-2026-0000024",
    "agent_id": "AG-04",
    "capability": "PRC.SEND_PO",
    "status": "completed",
    "workflow_id": "WF-2026-0002",
    "workflow_step": "po_send",
    "parent_task_id": null,
    "requested_by": "AG-04",
    "attempts": 1,
    "max_attempts": 3,
    "created_at": "2026-12-10T04:30:00+00:00",
    "started_at": "2026-12-10T04:30:00+00:00",
    "finished_at": "2026-12-10T04:30:00+00:00",
    "error": null,
    "llm": null,
    "tool_calls": [],
    "skills": [
     {
      "skill_id": "SKL-PR-05",
      "version": "1.0.0",
      "status": "ok",
      "error_code": null,
      "model": null,
      "llm_calls": 0,
      "tools_invoked": [],
      "tools_denied": [],
      "duration_ms": 4,
      "at": "2026-12-10T04:30:00+00:00"
     }
    ]
   }
  ],
  "related_workflows": [
   {
    "id": "WF-2026-0001",
    "definition": "WF-01",
    "status": "completed",
    "current_step": "closed",
    "wait_kind": null,
    "wait_key": null,
    "parent_workflow_id": null,
    "entity_type": "enquiry",
    "entity_id": "ENQ-2026-000418",
    "trace_id": "539ca8cc56acd5cb12fd1d850470b909",
    "created_at": "2026-12-07T04:00:00+00:00",
    "updated_at": "2026-12-10T04:30:00+00:00"
   }
  ],
  "related_tasks": [
   {
    "id": "TSK-2026-0000001",
    "agent_id": "AG-02",
    "capability": "SALES.MONITOR_MAIL",
    "status": "completed",
    "workflow_id": null,
    "workflow_step": null,
    "parent_task_id": null,
    "requested_by": "platform",
    "attempts": 1,
    "max_attempts": 3,
    "created_at": "2026-12-07T04:00:00+00:00",
    "started_at": "2026-12-07T04:00:00+00:00",
    "finished_at": "2026-12-07T04:00:00+00:00",
    "error": null
   },
   {
    "id": "TSK-2026-0000002",
    "agent_id": "AG-02",
    "capability": "SALES.EXTRACT_ENQUIRY",
    "status": "completed",
    "workflow_id": "WF-2026-0001",
    "workflow_step": "extract",
    "parent_task_id": null,
    "requested_by": "AG-02",
    "attempts": 1,
    "max_attempts": 3,
    "created_at": "2026-12-07T04:00:00+00:00",
    "started_at": "2026-12-07T04:00:00+00:00",
    "finished_at": "2026-12-07T04:00:00+00:00",
    "error": null
   },
   {
    "id": "TSK-2026-0000003",
    "agent_id": "AG-02",
    "capability": "SALES.IDENTIFY_CUSTOMER",
    "status": "completed",
    "workflow_id": "WF-2026-0001",
    "workflow_step": "identify",
    "parent_task_id": null,
    "requested_by": "AG-02",
    "attempts": 1,
    "max_attempts": 3,
    "created_at": "2026-12-07T04:00:00+00:00",
    "started_at": "2026-12-07T04:00:00+00:00",
    "finished_at": "2026-12-07T04:00:00+00:00",
    "error": null
   },
   {
    "id": "TSK-2026-0000004",
    "agent_id": "AG-03",
    "capability": "INV.CHECK_AVAILABILITY",
    "status": "completed",
    "workflow_id": "WF-2026-0001",
    "workflow_step": "avail",
    "parent_task_id": null,
    "requested_by": "AG-02",
    "attempts": 1,
    "max_attempts": 3,
    "created_at": "2026-12-07T04:00:00+00:00",
    "started_at": "2026-12-07T04:00:00+00:00",
    "finished_at": "2026-12-07T04:00:00+00:00",
    "error": null
   },
   {
    "id": "TSK-2026-0000005",
    "agent_id": "AG-03",
    "capability": "INV.SHORTAGE_CALC",
    "status": "completed",
    "workflow_id": "WF-2026-0001",
    "workflow_step": "supply",
    "parent_task_id": null,
    "requested_by": "AG-02",
    "attempts": 1,
    "max_attempts": 3,
    "created_at": "2026-12-07T04:00:00+00:00",
    "started_at": "2026-12-07T04:00:00+00:00",
    "finished_at": "2026-12-07T04:00:00+00:00",
    "error": null
   },
   {
    "id": "TSK-2026-0000006",
    "agent_id": "AG-04",
    "capability": "PRC.SUPPLY_OPTIONS",
    "status": "completed",
    "workflow_id": "WF-2026-0001",
    "workflow_step": "supply_options",
    "parent_task_id": null,
    "requested_by": "AG-02",
    "attempts": 1,
    "max_attempts": 3,
    "created_at": "2026-12-07T04:00:00+00:00",
    "started_at": "2026-12-07T04:00:00+00:00",
    "finished_at": "2026-12-07T04:00:00+00:00",
    "error": null
   },
   {
    "id": "TSK-2026-0000008",
    "agent_id": "AG-05",
    "capability": "PRD.LEADTIME_ESTIMATE",
    "status": "completed",
    "workflow_id": "WF-2026-0001",
    "workflow_step": "leadtime",
    "parent_task_id": null,
    "requested_by": "AG-02",
    "attempts": 1,
    "max_attempts": 3,
    "created_at": "2026-12-07T04:00:00+00:00",
    "started_at": "2026-12-07T04:00:00+00:00",
    "finished_at": "2026-12-07T04:00:00+00:00",
    "error": null
   },
   {
    "id": "TSK-2026-0000013",
    "agent_id": "AG-02",
    "capability": "SALES.SUBMIT_APPROVAL",
    "status": "waiting_approval",
    "workflow_id": "WF-2026-0001",
    "workflow_step": "policy",
    "parent_task_id": null,
    "requested_by": "AG-02",
    "attempts": 1,
    "max_attempts": 3,
    "created_at": "2026-12-07T04:00:00+00:00",
    "started_at": "2026-12-07T04:00:00+00:00",
    "finished_at": "2026-12-07T04:00:00+00:00",
    "error": null
   },
   {
    "id": "TSK-2026-0000007",
    "agent_id": "AG-04",
    "capability": "PRC.HANDLE_PR",
    "status": "completed",
    "workflow_id": null,
    "workflow_step": null,
    "parent_task_id": null,
    "requested_by": "AG-03",
    "attempts": 1,
    "max_attempts": 3,
    "created_at": "2026-12-07T04:00:00+00:00",
    "started_at": "2026-12-07T04:00:00+00:00",
    "finished_at": "2026-12-07T04:00:00+00:00",
    "error": null
   },
   {
    "id": "TSK-2026-0000011",
    "agent_id": "AG-08",
    "capability": "FIN.PRICE_QUOTE",
    "status": "completed",
    "workflow_id": "WF-2026-0001",
    "workflow_step": "price",
    "parent_task_id": null,
    "requested_by": "AG-02",
    "attempts": 1,
    "max_attempts": 3,
    "created_at": "2026-12-07T04:00:00+00:00",
    "started_at": "2026-12-07T04:00:00+00:00",
    "finished_at": "2026-12-07T04:00:00+00:00",
    "error": null
   },
   {
    "id": "TSK-2026-0000012",
    "agent_id": "AG-02",
    "capability": "SALES.DRAFT_QUOTATION",
    "status": "completed",
    "workflow_id": "WF-2026-0001",
    "workflow_step": "draft",
    "parent_task_id": null,
    "requested_by": "AG-02",
    "attempts": 1,
    "max_attempts": 3,
    "created_at": "2026-12-07T04:00:00+00:00",
    "started_at": "2026-12-07T04:00:00+00:00",
    "finished_at": "2026-12-07T04:00:00+00:00",
    "error": null
   }
  ],
  "approvals": [
   {
    "id": "APR-2026-0301",
    "action": "AP-QUO-SEND",
    "label": "Send quotation to the customer",
    "status": "approved",
    "band": "B2",
    "stage": 0,
    "stages": 1,
    "artifact_type": "quotation",
    "artifact_id": "QUO-2026-0142",
    "artifact_version": 1,
    "workflow_id": "WF-2026-0001",
    "execution_status": "executed",
    "created_at": "2026-12-07T04:00:00+00:00",
    "decided_at": "2026-12-07T04:00:00+00:00"
   },
   {
    "id": "APR-2026-0302",
    "action": "AP-RFQ-SEND",
    "label": "Send RFQ to suppliers",
    "status": "approved",
    "band": "B2",
    "stage": 0,
    "stages": 1,
    "artifact_type": "rfq",
    "artifact_id": "RFQ-2026-0121",
    "artifact_version": 1,
    "workflow_id": "WF-2026-0002",
    "execution_status": "executed",
    "created_at": "2026-12-07T04:00:00+00:00",
    "decided_at": "2026-12-07T04:00:00+00:00"
   },
   {
    "id": "APR-2026-0303",
    "action": "AP-SUP-SELECT",
    "label": "Supplier selection",
    "status": "approved",
    "band": "B2",
    "stage": 0,
    "stages": 1,
    "artifact_type": "comparison",
    "artifact_id": "CMP-2026-0061",
    "artifact_version": 1,
    "workflow_id": "WF-2026-0002",
    "execution_status": null,
    "created_at": "2026-12-10T04:30:00+00:00",
    "decided_at": "2026-12-10T04:30:00+00:00"
   },
   {
    "id": "APR-2026-0304",
    "action": "AP-PO-ISSUE",
    "label": "Issue purchase order",
    "status": "approved",
    "band": "B2",
    "stage": 0,
    "stages": 1,
    "artifact_type": "purchase_order",
    "artifact_id": "PO-2026-0412",
    "artifact_version": 1,
    "workflow_id": "WF-2026-0002",
    "execution_status": "executed",
    "created_at": "2026-12-10T04:30:00+00:00",
    "decided_at": "2026-12-10T04:30:00+00:00"
   }
  ],
  "events": [
   {
    "id": "EVT-2026-0000001",
    "type": "mail.received",
    "label": "Email received",
    "producer": "platform",
    "occurred_at": "2026-12-07T04:00:00+00:00",
    "workflow_id": null,
    "entity_type": "mail_message",
    "entity_id": "MSG-2026-000001",
    "data_mode": "live",
    "dispatched": true,
    "dead_letter": false
   },
   {
    "id": "EVT-2026-0000002",
    "type": "enquiry.created",
    "label": "Enquiry created",
    "producer": "AG-02",
    "occurred_at": "2026-12-07T04:00:00+00:00",
    "workflow_id": null,
    "entity_type": "enquiry",
    "entity_id": "ENQ-2026-000418",
    "data_mode": "live",
    "dispatched": true,
    "dead_letter": false
   },
   {
    "id": "EVT-2026-0000003",
    "type": "shortage.identified",
    "label": "Material shortage identified",
    "producer": "AG-03",
    "occurred_at": "2026-12-07T04:00:00+00:00",
    "workflow_id": "WF-2026-0001",
    "entity_type": "material_shortage",
    "entity_id": "SHT-2026-0001",
    "data_mode": "simulated",
    "dispatched": true,
    "dead_letter": false
   },
   {
    "id": "EVT-2026-0000004",
    "type": "approval.pending",
    "label": "Approval requested",
    "producer": "AG-02",
    "occurred_at": "2026-12-07T04:00:00+00:00",
    "workflow_id": "WF-2026-0001",
    "entity_type": "approval",
    "entity_id": "APR-2026-0301",
    "data_mode": "live",
    "dispatched": true,
    "dead_letter": false
   },
   {
    "id": "EVT-2026-0000007",
    "type": "approval.pending",
    "label": "Approval requested",
    "producer": "AG-04",
    "occurred_at": "2026-12-07T04:00:00+00:00",
    "workflow_id": "WF-2026-0002",
    "entity_type": "approval",
    "entity_id": "APR-2026-0302",
    "data_mode": "live",
    "dispatched": true,
    "dead_letter": false
   },
   {
    "id": "EVT-2026-0000020",
    "type": "approval.pending",
    "label": "Approval requested",
    "producer": "AG-04",
    "occurred_at": "2026-12-10T04:30:00+00:00",
    "workflow_id": "WF-2026-0002",
    "entity_type": "approval",
    "entity_id": "APR-2026-0303",
    "data_mode": "live",
    "dispatched": true,
    "dead_letter": false
   },
   {
    "id": "EVT-2026-0000021",
    "type": "approval.pending",
    "label": "Approval requested",
    "producer": "AG-04",
    "occurred_at": "2026-12-10T04:30:00+00:00",
    "workflow_id": "WF-2026-0002",
    "entity_type": "approval",
    "entity_id": "APR-2026-0304",
    "data_mode": "live",
    "dispatched": true,
    "dead_letter": false
   }
  ]
 },
 "WF-2026-0001": {
  "focus": {
   "kind": "workflow",
   "id": "WF-2026-0001",
   "task": null
  },
  "trace_id": "539ca8cc56acd5cb12fd1d850470b909",
  "workflow": {
   "id": "WF-2026-0001",
   "definition": "WF-01",
   "status": "completed",
   "current_step": "closed",
   "wait_kind": null,
   "wait_key": null,
   "parent_workflow_id": null,
   "entity_type": "enquiry",
   "entity_id": "ENQ-2026-000418",
   "trace_id": "539ca8cc56acd5cb12fd1d850470b909",
   "created_at": "2026-12-07T04:00:00+00:00",
   "updated_at": "2026-12-10T04:30:00+00:00",
   "log": [
    {
     "step": "extract",
     "outcome": "waiting_tasks",
     "detail": [
      "TSK-2026-0000002"
     ],
     "at": "2026-12-07T04:00:00+00:00"
    },
    {
     "step": "identify",
     "outcome": "waiting_tasks",
     "detail": [
      "TSK-2026-0000003"
     ],
     "at": "2026-12-07T04:00:00+00:00"
    },
    {
     "step": "check_info",
     "outcome": "done",
     "detail": "avail",
     "at": "2026-12-07T04:00:00+00:00"
    },
    {
     "step": "avail",
     "outcome": "waiting_tasks",
     "detail": [
      "TSK-2026-0000004"
     ],
     "at": "2026-12-07T04:00:00+00:00"
    },
    {
     "step": "supply",
     "outcome": "waiting_tasks",
     "detail": [
      "TSK-2026-0000005"
     ],
     "at": "2026-12-07T04:00:00+00:00"
    },
    {
     "step": "supply_options",
     "outcome": "waiting_tasks",
     "detail": [
      "TSK-2026-0000006"
     ],
     "at": "2026-12-07T04:00:00+00:00"
    },
    {
     "step": "leadtime",
     "outcome": "waiting_tasks",
     "detail": [
      "TSK-2026-0000008"
     ],
     "at": "2026-12-07T04:00:00+00:00"
    },
    {
     "step": "price",
     "outcome": "waiting_tasks",
     "detail": [
      "TSK-2026-0000011"
     ],
     "at": "2026-12-07T04:00:00+00:00"
    },
    {
     "step": "draft",
     "outcome": "waiting_tasks",
     "detail": [
      "TSK-2026-0000012"
     ],
     "at": "2026-12-07T04:00:00+00:00"
    },
    {
     "step": "policy",
     "outcome": "waiting_tasks",
     "detail": [
      "TSK-2026-0000013"
     ],
     "at": "2026-12-07T04:00:00+00:00"
    },
    {
     "step": "await_approval",
     "outcome": "waiting_approval",
     "detail": "APR-2026-0301",
     "at": "2026-12-07T04:00:00+00:00"
    },
    {
     "step": "after_approval",
     "outcome": "done",
     "detail": "send",
     "at": "2026-12-07T04:00:00+00:00"
    },
    {
     "step": "send",
     "outcome": "waiting_tasks",
     "detail": [
      "TSK-2026-0000014"
     ],
     "at": "2026-12-07T04:00:00+00:00"
    },
    {
     "step": "after_send",
     "outcome": "waiting_event",
     "detail": "opportunity.closed:ENQ-2026-000418",
     "at": "2026-12-07T04:00:00+00:00"
    },
    {
     "step": "closed",
     "outcome": "completed",
     "detail": "won",
     "at": "2026-12-10T04:30:00+00:00"
    }
   ]
  },
  "tasks": [
   {
    "id": "TSK-2026-0000002",
    "agent_id": "AG-02",
    "capability": "SALES.EXTRACT_ENQUIRY",
    "status": "completed",
    "workflow_id": "WF-2026-0001",
    "workflow_step": "extract",
    "parent_task_id": null,
    "requested_by": "AG-02",
    "attempts": 1,
    "max_attempts": 3,
    "created_at": "2026-12-07T04:00:00+00:00",
    "started_at": "2026-12-07T04:00:00+00:00",
    "finished_at": "2026-12-07T04:00:00+00:00",
    "error": null,
    "llm": {
     "calls": 1,
     "input_tokens": 0,
     "output_tokens": 0,
     "cost_inr": "0",
     "retries": 0,
     "failed": 0,
     "models": [
      "fixture-rules"
     ],
     "aliases": [
      "standard-model"
     ],
     "routes": [
      "primary"
     ]
    },
    "tool_calls": [
     {
      "tool_id": "TL-SA-05",
      "tool_name": "items.search",
      "status": "ok",
      "error_code": null,
      "attempts": 1,
      "latency_ms": 2,
      "at": "2026-12-07T04:00:00+00:00"
     }
    ],
    "skills": [
     {
      "skill_id": "SKL-SA-02",
      "version": "1.1.0",
      "status": "ok",
      "error_code": null,
      "model": "fixture-rules",
      "llm_calls": 1,
      "tools_invoked": [],
      "tools_denied": [],
      "duration_ms": 7,
      "at": "2026-12-07T04:00:00+00:00"
     },
     {
      "skill_id": "SKL-SA-04",
      "version": "1.0.0",
      "status": "ok",
      "error_code": null,
      "model": null,
      "llm_calls": 0,
      "tools_invoked": [
       "TL-SA-05"
      ],
      "tools_denied": [],
      "duration_ms": 8,
      "at": "2026-12-07T04:00:00+00:00"
     }
    ]
   },
   {
    "id": "TSK-2026-0000003",
    "agent_id": "AG-02",
    "capability": "SALES.IDENTIFY_CUSTOMER",
    "status": "completed",
    "workflow_id": "WF-2026-0001",
    "workflow_step": "identify",
    "parent_task_id": null,
    "requested_by": "AG-02",
    "attempts": 1,
    "max_attempts": 3,
    "created_at": "2026-12-07T04:00:00+00:00",
    "started_at": "2026-12-07T04:00:00+00:00",
    "finished_at": "2026-12-07T04:00:00+00:00",
    "error": null,
    "llm": null,
    "tool_calls": [],
    "skills": []
   },
   {
    "id": "TSK-2026-0000004",
    "agent_id": "AG-03",
    "capability": "INV.CHECK_AVAILABILITY",
    "status": "completed",
    "workflow_id": "WF-2026-0001",
    "workflow_step": "avail",
    "parent_task_id": null,
    "requested_by": "AG-02",
    "attempts": 1,
    "max_attempts": 3,
    "created_at": "2026-12-07T04:00:00+00:00",
    "started_at": "2026-12-07T04:00:00+00:00",
    "finished_at": "2026-12-07T04:00:00+00:00",
    "error": null,
    "llm": null,
    "tool_calls": [],
    "skills": []
   },
   {
    "id": "TSK-2026-0000005",
    "agent_id": "AG-03",
    "capability": "INV.SHORTAGE_CALC",
    "status": "completed",
    "workflow_id": "WF-2026-0001",
    "workflow_step": "supply",
    "parent_task_id": null,
    "requested_by": "AG-02",
    "attempts": 1,
    "max_attempts": 3,
    "created_at": "2026-12-07T04:00:00+00:00",
    "started_at": "2026-12-07T04:00:00+00:00",
    "finished_at": "2026-12-07T04:00:00+00:00",
    "error": null,
    "llm": null,
    "tool_calls": [],
    "skills": []
   },
   {
    "id": "TSK-2026-0000006",
    "agent_id": "AG-04",
    "capability": "PRC.SUPPLY_OPTIONS",
    "status": "completed",
    "workflow_id": "WF-2026-0001",
    "workflow_step": "supply_options",
    "parent_task_id": null,
    "requested_by": "AG-02",
    "attempts": 1,
    "max_attempts": 3,
    "created_at": "2026-12-07T04:00:00+00:00",
    "started_at": "2026-12-07T04:00:00+00:00",
    "finished_at": "2026-12-07T04:00:00+00:00",
    "error": null,
    "llm": null,
    "tool_calls": [],
    "skills": []
   },
   {
    "id": "TSK-2026-0000008",
    "agent_id": "AG-05",
    "capability": "PRD.LEADTIME_ESTIMATE",
    "status": "completed",
    "workflow_id": "WF-2026-0001",
    "workflow_step": "leadtime",
    "parent_task_id": null,
    "requested_by": "AG-02",
    "attempts": 1,
    "max_attempts": 3,
    "created_at": "2026-12-07T04:00:00+00:00",
    "started_at": "2026-12-07T04:00:00+00:00",
    "finished_at": "2026-12-07T04:00:00+00:00",
    "error": null,
    "llm": null,
    "tool_calls": [],
    "skills": []
   },
   {
    "id": "TSK-2026-0000013",
    "agent_id": "AG-02",
    "capability": "SALES.SUBMIT_APPROVAL",
    "status": "waiting_approval",
    "workflow_id": "WF-2026-0001",
    "workflow_step": "policy",
    "parent_task_id": null,
    "requested_by": "AG-02",
    "attempts": 1,
    "max_attempts": 3,
    "created_at": "2026-12-07T04:00:00+00:00",
    "started_at": "2026-12-07T04:00:00+00:00",
    "finished_at": "2026-12-07T04:00:00+00:00",
    "error": null,
    "llm": null,
    "tool_calls": [],
    "skills": []
   },
   {
    "id": "TSK-2026-0000014",
    "agent_id": "AG-02",
    "capability": "SALES.SEND_QUOTATION",
    "status": "completed",
    "workflow_id": "WF-2026-0001",
    "workflow_step": "send",
    "parent_task_id": null,
    "requested_by": "AG-02",
    "attempts": 1,
    "max_attempts": 3,
    "created_at": "2026-12-07T04:00:00+00:00",
    "started_at": "2026-12-07T04:00:00+00:00",
    "finished_at": "2026-12-07T04:00:00+00:00",
    "error": null,
    "llm": null,
    "tool_calls": [],
    "skills": [
     {
      "skill_id": "SKL-SA-05",
      "version": "1.0.0",
      "status": "ok",
      "error_code": null,
      "model": null,
      "llm_calls": 0,
      "tools_invoked": [],
      "tools_denied": [],
      "duration_ms": 3,
      "at": "2026-12-07T04:00:00+00:00"
     }
    ]
   },
   {
    "id": "TSK-2026-0000011",
    "agent_id": "AG-08",
    "capability": "FIN.PRICE_QUOTE",
    "status": "completed",
    "workflow_id": "WF-2026-0001",
    "workflow_step": "price",
    "parent_task_id": null,
    "requested_by": "AG-02",
    "attempts": 1,
    "max_attempts": 3,
    "created_at": "2026-12-07T04:00:00+00:00",
    "started_at": "2026-12-07T04:00:00+00:00",
    "finished_at": "2026-12-07T04:00:00+00:00",
    "error": null,
    "llm": null,
    "tool_calls": [],
    "skills": []
   },
   {
    "id": "TSK-2026-0000012",
    "agent_id": "AG-02",
    "capability": "SALES.DRAFT_QUOTATION",
    "status": "completed",
    "workflow_id": "WF-2026-0001",
    "workflow_step": "draft",
    "parent_task_id": null,
    "requested_by": "AG-02",
    "attempts": 1,
    "max_attempts": 3,
    "created_at": "2026-12-07T04:00:00+00:00",
    "started_at": "2026-12-07T04:00:00+00:00",
    "finished_at": "2026-12-07T04:00:00+00:00",
    "error": null,
    "llm": null,
    "tool_calls": [],
    "skills": [
     {
      "skill_id": "SKL-SA-05",
      "version": "1.0.0",
      "status": "ok",
      "error_code": null,
      "model": null,
      "llm_calls": 0,
      "tools_invoked": [],
      "tools_denied": [],
      "duration_ms": 7,
      "at": "2026-12-07T04:00:00+00:00"
     }
    ]
   }
  ],
  "related_workflows": [
   {
    "id": "WF-2026-0002",
    "definition": "WF-02",
    "status": "waiting",
    "current_step": "track",
    "wait_kind": "event",
    "wait_key": "po.closed:PO-2026-0412",
    "parent_workflow_id": null,
    "entity_type": "purchase_requisition",
    "entity_id": "PR-2026-0087",
    "trace_id": "539ca8cc56acd5cb12fd1d850470b909",
    "created_at": "2026-12-07T04:00:00+00:00",
    "updated_at": "2026-12-10T04:30:00+00:00"
   }
  ],
  "related_tasks": [
   {
    "id": "TSK-2026-0000001",
    "agent_id": "AG-02",
    "capability": "SALES.MONITOR_MAIL",
    "status": "completed",
    "workflow_id": null,
    "workflow_step": null,
    "parent_task_id": null,
    "requested_by": "platform",
    "attempts": 1,
    "max_attempts": 3,
    "created_at": "2026-12-07T04:00:00+00:00",
    "started_at": "2026-12-07T04:00:00+00:00",
    "finished_at": "2026-12-07T04:00:00+00:00",
    "error": null
   },
   {
    "id": "TSK-2026-0000009",
    "agent_id": "AG-04",
    "capability": "PRC.SUPPLIER_LOOKUP",
    "status": "completed",
    "workflow_id": "WF-2026-0002",
    "workflow_step": "suppliers",
    "parent_task_id": null,
    "requested_by": "AG-04",
    "attempts": 1,
    "max_attempts": 3,
    "created_at": "2026-12-07T04:00:00+00:00",
    "started_at": "2026-12-07T04:00:00+00:00",
    "finished_at": "2026-12-07T04:00:00+00:00",
    "error": null
   },
   {
    "id": "TSK-2026-0000010",
    "agent_id": "AG-04",
    "capability": "PRC.DRAFT_RFQ",
    "status": "completed",
    "workflow_id": "WF-2026-0002",
    "workflow_step": "rfq_draft",
    "parent_task_id": null,
    "requested_by": "AG-04",
    "attempts": 1,
    "max_attempts": 3,
    "created_at": "2026-12-07T04:00:00+00:00",
    "started_at": "2026-12-07T04:00:00+00:00",
    "finished_at": "2026-12-07T04:00:00+00:00",
    "error": null
   },
   {
    "id": "TSK-2026-0000007",
    "agent_id": "AG-04",
    "capability": "PRC.HANDLE_PR",
    "status": "completed",
    "workflow_id": null,
    "workflow_step": null,
    "parent_task_id": null,
    "requested_by": "AG-03",
    "attempts": 1,
    "max_attempts": 3,
    "created_at": "2026-12-07T04:00:00+00:00",
    "started_at": "2026-12-07T04:00:00+00:00",
    "finished_at": "2026-12-07T04:00:00+00:00",
    "error": null
   }
  ],
  "approvals": [
   {
    "id": "APR-2026-0301",
    "action": "AP-QUO-SEND",
    "label": "Send quotation to the customer",
    "status": "approved",
    "band": "B2",
    "stage": 0,
    "stages": 1,
    "artifact_type": "quotation",
    "artifact_id": "QUO-2026-0142",
    "artifact_version": 1,
    "workflow_id": "WF-2026-0001",
    "execution_status": "executed",
    "created_at": "2026-12-07T04:00:00+00:00",
    "decided_at": "2026-12-07T04:00:00+00:00"
   }
  ],
  "events": [
   {
    "id": "EVT-2026-0000001",
    "type": "mail.received",
    "label": "Email received",
    "producer": "platform",
    "occurred_at": "2026-12-07T04:00:00+00:00",
    "workflow_id": null,
    "entity_type": "mail_message",
    "entity_id": "MSG-2026-000001",
    "data_mode": "live",
    "dispatched": true,
    "dead_letter": false
   },
   {
    "id": "EVT-2026-0000002",
    "type": "enquiry.created",
    "label": "Enquiry created",
    "producer": "AG-02",
    "occurred_at": "2026-12-07T04:00:00+00:00",
    "workflow_id": null,
    "entity_type": "enquiry",
    "entity_id": "ENQ-2026-000418",
    "data_mode": "live",
    "dispatched": true,
    "dead_letter": false
   },
   {
    "id": "EVT-2026-0000003",
    "type": "shortage.identified",
    "label": "Material shortage identified",
    "producer": "AG-03",
    "occurred_at": "2026-12-07T04:00:00+00:00",
    "workflow_id": "WF-2026-0001",
    "entity_type": "material_shortage",
    "entity_id": "SHT-2026-0001",
    "data_mode": "simulated",
    "dispatched": true,
    "dead_letter": false
   },
   {
    "id": "EVT-2026-0000004",
    "type": "approval.pending",
    "label": "Approval requested",
    "producer": "AG-02",
    "occurred_at": "2026-12-07T04:00:00+00:00",
    "workflow_id": "WF-2026-0001",
    "entity_type": "approval",
    "entity_id": "APR-2026-0301",
    "data_mode": "live",
    "dispatched": true,
    "dead_letter": false
   },
   {
    "id": "EVT-2026-0000019",
    "type": "workflow.finished",
    "label": "Workflow finished",
    "producer": "platform",
    "occurred_at": "2026-12-10T04:30:00+00:00",
    "workflow_id": "WF-2026-0001",
    "entity_type": "workflow",
    "entity_id": "WF-2026-0001",
    "data_mode": "live",
    "dispatched": true,
    "dead_letter": false
   }
  ]
 }
};

export const FLOW_TASK_EXECUTIONS: Record<string, FlowExecution> = {
 "TSK-2026-0000027": {
  "focus": {
   "kind": "task",
   "id": "TSK-2026-0000027",
   "task": {
    "id": "TSK-2026-0000027",
    "agent_id": "AG-04",
    "capability": "PRC.MONITOR_MAIL",
    "status": "completed",
    "workflow_id": null,
    "workflow_step": null,
    "parent_task_id": null,
    "requested_by": "platform",
    "attempts": 1,
    "max_attempts": 3,
    "created_at": "2026-12-14T05:30:00+00:00",
    "started_at": "2026-12-14T05:30:00+00:00",
    "finished_at": "2026-12-14T05:30:00+00:00",
    "error": null
   }
  },
  "trace_id": "2c8a4ea1f4ff1a03a3e750111185a0d9",
  "workflow": null,
  "tasks": [
   {
    "id": "TSK-2026-0000027",
    "agent_id": "AG-04",
    "capability": "PRC.MONITOR_MAIL",
    "status": "completed",
    "workflow_id": null,
    "workflow_step": null,
    "parent_task_id": null,
    "requested_by": "platform",
    "attempts": 1,
    "max_attempts": 3,
    "created_at": "2026-12-14T05:30:00+00:00",
    "started_at": "2026-12-14T05:30:00+00:00",
    "finished_at": "2026-12-14T05:30:00+00:00",
    "error": null,
    "llm": {
     "calls": 1,
     "input_tokens": 0,
     "output_tokens": 0,
     "cost_inr": "0",
     "retries": 0,
     "failed": 0,
     "models": [
      "fixture-rules"
     ],
     "aliases": [
      "fast-model"
     ],
     "routes": [
      "primary"
     ]
    },
    "tool_calls": [],
    "skills": [
     {
      "skill_id": "SKL-PR-03",
      "version": "1.1.0",
      "status": "ok",
      "error_code": null,
      "model": "fixture-rules",
      "llm_calls": 1,
      "tools_invoked": [],
      "tools_denied": [],
      "duration_ms": 4,
      "at": "2026-12-14T05:30:00+00:00"
     }
    ]
   }
  ],
  "related_workflows": [
   {
    "id": "WF-2026-0003",
    "definition": "WF-04",
    "status": "waiting",
    "current_step": "monitor",
    "wait_kind": "event",
    "wait_key": "po.closed:PO-2026-0412",
    "parent_workflow_id": null,
    "entity_type": "delay_record",
    "entity_id": "DLY-2026-0001",
    "trace_id": "2c8a4ea1f4ff1a03a3e750111185a0d9",
    "created_at": "2026-12-14T05:30:00+00:00",
    "updated_at": "2026-12-14T05:30:00+00:00"
   }
  ],
  "related_tasks": [
   {
    "id": "TSK-2026-0000029",
    "agent_id": "AG-04",
    "capability": "PRC.DELAY_MANAGE",
    "status": "completed",
    "workflow_id": "WF-2026-0003",
    "workflow_step": "pack",
    "parent_task_id": null,
    "requested_by": "AG-04",
    "attempts": 1,
    "max_attempts": 3,
    "created_at": "2026-12-14T05:30:00+00:00",
    "started_at": "2026-12-14T05:30:00+00:00",
    "finished_at": "2026-12-14T05:30:00+00:00",
    "error": null
   },
   {
    "id": "TSK-2026-0000028",
    "agent_id": "AG-04",
    "capability": "PRC.TRACK_CONFIRM",
    "status": "completed",
    "workflow_id": null,
    "workflow_step": null,
    "parent_task_id": null,
    "requested_by": "AG-04",
    "attempts": 1,
    "max_attempts": 3,
    "created_at": "2026-12-14T05:30:00+00:00",
    "started_at": "2026-12-14T05:30:00+00:00",
    "finished_at": "2026-12-14T05:30:00+00:00",
    "error": null
   }
  ],
  "approvals": [
   {
    "id": "APR-2026-0305",
    "action": "AP-SUP-FUP-SEND",
    "label": "Send supplier follow-up",
    "status": "approved",
    "band": null,
    "stage": 0,
    "stages": 1,
    "artifact_type": "supplier_followup",
    "artifact_id": "SFU-2026-0001",
    "artifact_version": 1,
    "workflow_id": null,
    "execution_status": "executed",
    "created_at": "2026-12-14T05:30:00+00:00",
    "decided_at": "2026-12-14T05:30:00+00:00"
   }
  ],
  "events": [
   {
    "id": "EVT-2026-0000026",
    "type": "mail.received",
    "label": "Email received",
    "producer": "platform",
    "occurred_at": "2026-12-14T05:30:00+00:00",
    "workflow_id": null,
    "entity_type": "mail_message",
    "entity_id": "MSG-2026-000011",
    "data_mode": "live",
    "dispatched": true,
    "dead_letter": false
   },
   {
    "id": "EVT-2026-0000027",
    "type": "po.eta_changed",
    "label": "Supplier ETA changed",
    "producer": "AG-04",
    "occurred_at": "2026-12-14T05:30:00+00:00",
    "workflow_id": null,
    "entity_type": "purchase_order",
    "entity_id": "PO-2026-0412",
    "data_mode": "live",
    "dispatched": true,
    "dead_letter": false
   },
   {
    "id": "EVT-2026-0000028",
    "type": "approval.pending",
    "label": "Approval requested",
    "producer": "AG-04",
    "occurred_at": "2026-12-14T05:30:00+00:00",
    "workflow_id": null,
    "entity_type": "approval",
    "entity_id": "APR-2026-0305",
    "data_mode": "live",
    "dispatched": true,
    "dead_letter": false
   }
  ]
 },
 "TSK-2026-0000030": {
  "focus": {
   "kind": "task",
   "id": "TSK-2026-0000030",
   "task": {
    "id": "TSK-2026-0000030",
    "agent_id": "AG-04",
    "capability": "PRC.MONITOR_MAIL",
    "status": "completed",
    "workflow_id": null,
    "workflow_step": null,
    "parent_task_id": null,
    "requested_by": "platform",
    "attempts": 1,
    "max_attempts": 3,
    "created_at": "2026-12-14T05:30:00+00:00",
    "started_at": "2026-12-14T05:30:00+00:00",
    "finished_at": "2026-12-14T05:30:00+00:00",
    "error": null
   }
  },
  "trace_id": "0a2201be3d43752bb824f32559befed5",
  "workflow": null,
  "tasks": [
   {
    "id": "TSK-2026-0000030",
    "agent_id": "AG-04",
    "capability": "PRC.MONITOR_MAIL",
    "status": "completed",
    "workflow_id": null,
    "workflow_step": null,
    "parent_task_id": null,
    "requested_by": "platform",
    "attempts": 1,
    "max_attempts": 3,
    "created_at": "2026-12-14T05:30:00+00:00",
    "started_at": "2026-12-14T05:30:00+00:00",
    "finished_at": "2026-12-14T05:30:00+00:00",
    "error": null,
    "llm": {
     "calls": 1,
     "input_tokens": 0,
     "output_tokens": 0,
     "cost_inr": "0",
     "retries": 0,
     "failed": 0,
     "models": [
      "fixture-rules"
     ],
     "aliases": [
      "fast-model"
     ],
     "routes": [
      "primary"
     ]
    },
    "tool_calls": [],
    "skills": [
     {
      "skill_id": "SKL-PR-03",
      "version": "1.1.0",
      "status": "ok",
      "error_code": null,
      "model": "fixture-rules",
      "llm_calls": 1,
      "tools_invoked": [],
      "tools_denied": [],
      "duration_ms": 4,
      "at": "2026-12-14T05:30:00+00:00"
     }
    ]
   }
  ],
  "related_workflows": [],
  "related_tasks": [
   {
    "id": "TSK-2026-0000031",
    "agent_id": "AG-04",
    "capability": "PRC.TRACK_CONFIRM",
    "status": "completed",
    "workflow_id": null,
    "workflow_step": null,
    "parent_task_id": null,
    "requested_by": "AG-04",
    "attempts": 1,
    "max_attempts": 3,
    "created_at": "2026-12-14T05:30:00+00:00",
    "started_at": "2026-12-14T05:30:00+00:00",
    "finished_at": "2026-12-14T05:30:00+00:00",
    "error": null
   }
  ],
  "approvals": [],
  "events": [
   {
    "id": "EVT-2026-0000029",
    "type": "mail.received",
    "label": "Email received",
    "producer": "platform",
    "occurred_at": "2026-12-14T05:30:00+00:00",
    "workflow_id": null,
    "entity_type": "mail_message",
    "entity_id": "MSG-2026-000012",
    "data_mode": "live",
    "dispatched": true,
    "dead_letter": false
   }
  ]
 }
};
