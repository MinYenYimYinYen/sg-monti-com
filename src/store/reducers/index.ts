import { combineReducers } from "redux";
import globalSettingsReducer from "@/app/globalSettings/_lib/globalSettingsSlice";
import uiReducer from "@/store/reduxUtil/uiSlice";
import authReducer from "@/app/auth/authSlice";
import companyReducer from "@/app/realGreen/company/companySlice";
import callAheadReducer from "@/app/realGreen/callAhead/callAheadSlice";
import discountReducer from "@/app/realGreen/discount/discountSlice";
import employeeReducer from "@/app/realGreen/employee/employeeSlice";
import flagReducer from "@/app/realGreen/flag/flagSlice";
import custFlagReducer from "@/app/realGreen/custFlag/_lib/custFlagSlice";
import progServReducer from "@/app/realGreen/progServ/_lib/slice/progServSlice";
import productReducer from "@/app/realGreen/product/_lib/slices/productSlice";
import unitConfigReducer from "@/app/realGreen/product/unitConfig/unitConfigSlice";

import priceTableReducer from "@/app/realGreen/priceTable/priceTableSlice";
import { serviceConditionReducer } from "@/app/realGreen/serviceCondition/_lib/serviceConditionSlice";

import taxCodeReducer from "@/app/realGreen/taxCode/taxCodeSlice";
import zipCodeReducer from "@/app/realGreen/zipCode/zipCodeSlice";
import rgAccountReducer from "@/app/realGreen/rgAccount/rgAccountSlice";
import { accountMappingReducer } from "@/app/account/accountMappingSlice";
import { depositFieldMappingReducer } from "@/app/javelin/depositMapping/depositFieldMappingSlice";
import { customerReducer } from "@/store/reducers/customerReducers";
import centralDocPropsReducer from "@/app/csv/_lib/centralDocPropsSlice";
import { conditionReducer } from "@/app/realGreen/conditionCode/conditionSlice";
import { callLogReducer } from "@/app/realGreen/callLog/callLogSlice";
import { appMethodReducer } from "@/app/appMethod/appMethodSlice";
import createAppMethodReducer from "@/app/appMethod/appMethodCreate/createAppMethodSlice";
import assignmentReducer from "@/app/assignment/assignmentSlice";
import quickSendReducer from "@/app/quickSend/quickSendSlice";
import { storedTemplatesReducer } from "@/app/quickSend/storedTemplates/storedTemplatesSlice";
import prepayReducer from "@/app/realGreen/prepay/prepaySlice";
import { serviceEtaReducer } from "@/app/scheduling/eta/serviceEtaSlice";
import { inventoryReducer } from "@/app/inventory/inventorySlice";
import { salesTaxUIReducer } from "@/app/salesTax/salesTaxUISlice";
import { salesTaxMappingReducer } from "@/app/salesTax/salesTaxMapping/salesTaxMappingSlice";
import { stateTaxRevenueGroupReducer } from "@/app/salesTax/stateTaxRevenueGroups/stateTaxRevenueGroupSlice";
import javelinReducer from "@/app/javelin/javelinSlice";
import depositReducer from "@/app/javelin/depositSlice";
import ckDepositReducer from "@/app/javelin/ckDepositSlice";
import { priorityServiceReducer } from "@/app/priorityService/priorityServiceSlice";
import { plannedTimeOffReducer } from "@/app/plannedTimeOff/plannedTimeOffSlice";
import { holidayReducer } from "@/app/holiday/holidaySlice";
import { timeCardReducer } from "@/app/timeCard/timeCardSlice";
import { timeCardImportReducer } from "@/app/timeCard/import/timeCardImportSlice";
import { timeCardPayrollReducer } from "@/app/timeCard/payroll/timeCardPayrollSlice";
import { timeCardReportsReducer } from "@/app/timeCard/reports/timeCardReportsSlice";
import { customerValueFilterReducer } from "@/app/bizPlan/customerValue/customerValueFilterSlice";
import { productivityReducer } from "@/app/productivity/productivitySlice";
import { flagRuleReducer } from "@/app/flagRule/flagRuleSlice";
import { employeeAvailabilityReducer } from "@/app/employeeAvailability/employeeAvailabilitySlice";
import { sanityReducer } from "@/app/sanity/sanitySlice";
import seasonIncreasesReducer from "@/app/priceIncrease/seasonIncreases/seasonIncreasesSlice";
import storedImageReducer from "@/app/storedImage/storedImageSlice";
import studyDeckReducer from "@/app/studyDecks/studyDeckSlice";
import studySectionReducer from "@/app/studyDecks/studySections/studySectionSlice";
import studyCardReducer from "@/app/studyDecks/studySections/studyCards/studyCardSlice";
import deckAssignmentReducer from "@/app/studyDecks/deckAssignments/deckAssignmentSlice";
import studySessionReducer from "@/app/studyDecks/studySession/studySessionSlice";
import studyProgressReducer from "@/app/studyDecks/studyProgress/studyProgressSlice";
import storedPdfReducer from "@/app/storedPDF/storedPdfSlice";
import equipmentClassReducer from "@/app/equipment/equipmentClass/equipmentClassSlice";
import partReducer from "@/app/equipment/part/partSlice";
import equipmentReducer from "@/app/equipment/equipment/equipmentSlice";
import maintenanceRequestReducer from "@/app/equipment/maintenanceRequest/maintenanceRequestSlice";
import maintenanceIssueReducer from "@/app/equipment/maintenanceIssue/maintenanceIssueSlice";
import { inboxWorkspaceReducer } from "@/app/maintenance/inbox/inboxWorkspaceSlice";
import storedPdfPageCacheReducer from "@/app/storedPDF/pageCache/pageCacheSlice";
import pastedImageReducer from "@/app/storedImage/pastedImage/pastedImageSlice";
import priceIncreaseSettingsReducer from "@/app/priceIncrease/settings/settingsSlice";
import priceIncreaseConfigReducer from "@/app/priceIncrease/config/_lib/priceIncreaseConfigSlice";
import { topicReducer } from "@/app/knowledgeBase/topic/topicSlice";
import { topicDetailReducer } from "@/app/knowledgeBase/topicDetail/topicDetailSlice";
import { topicEditorReducer } from "@/app/knowledgeBase/editor/topicEditorSlice";
import { knowledgeBaseWorkspaceReducer } from "@/app/knowledgeBase/workspace/knowledgeBaseWorkspaceSlice";
import { knowledgeBaseSettingsReducer } from "@/app/knowledgeBase/knowledgeBaseSettings/knowledgeBaseSettingsSlice";
import { claudeSessionReducer } from "@/app/claudeSession/claudeSessionSlice";
import { askAwayReducer } from "@/app/askAway/askAwaySlice";
import { claudeCardsReducer } from "@/app/learn/admin/claude/claudeCardsSlice";
import capabilityBundleReducer from "@/app/permission/capabilityBundle/capabilityBundleSlice";
import userCapabilitiesReducer from "@/app/permission/userCapabilities/userCapabilitiesSlice";
import { corruptedSyncRecordReducer } from "@/app/realGreen/customer/sync/corruptedRecords/corruptedSyncRecordSlice";
import { prepayConfigReducer } from "@/app/prepayLetters/config/prepayConfigSlice";
import { upsellPrioritiesReducer } from "@/app/prepayLetters/upsellPriorities/upsellPrioritiesSlice";
import { paceReducer } from "@/app/pace/paceSlice";
import { paceAssignmentGroupReducer } from "@/app/pace/assignmentGroup/assignmentGroupSlice";
import { paceGroupSequenceReducer } from "@/app/pace/groupSequence/groupSequenceSlice";
import { paceAssignmentPlanReducer } from "@/app/pace/assignmentPlan/assignmentPlanSlice";
import { paceSeasonPlanReducer } from "@/app/pace/seasonPlan/seasonPlanSlice";
import { burndownReducer } from "@/app/pace/burndown/burndownSlice";
import { formTemplateReducer } from "@/app/formTemplate/formTemplateSlice";
import { renewalLettersReducer } from "@/app/prepayLetters/renewalLetters/renewalLettersSlice";
import { routeNoteReducer } from "@/app/routeNotes/routeNoteSlice";
import { urgentReducer } from "@/app/pace/priorities/urgentSlice";
import { qboConnectionReducer } from "@/app/qbo/connection/qboConnectionSlice";
import { qboAccountReducer } from "@/app/qbo/account/qboAccountSlice";
import { qboVendorReducer } from "@/app/qbo/vendor/qboVendorSlice";
import { qboCustomerReducer } from "@/app/qbo/customer/qboCustomerSlice";
import { qboEmployeeReducer } from "@/app/qbo/employee/qboEmployeeSlice";
import { qboPurchaseReducer } from "@/app/qbo/purchase/qboPurchaseSlice";
import { qboJournalEntryReducer } from "@/app/qbo/journalEntry/qboJournalEntrySlice";
import { qboBalanceSheetReducer } from "@/app/qbo/balanceSheet/qboBalanceSheetSlice";
import { salesTaxPostingReducer } from "@/app/salesTax/salesTaxPosting/salesTaxPostingSlice";
import { importCCTxnMappingReducer } from "@/app/qbo/importCCTxn/importCCTxnMappingSlice";
import { importRowReducer } from "@/app/qbo/importCCTxn/rows/importRowSlice";
import { importPostReducer } from "@/app/qbo/importCCTxn/post/importPostSlice";
import { importDecisionReducer } from "@/app/qbo/importCCTxn/decisions/importDecisionSlice";
import { ccTxnEntryReducer } from "@/app/qbo/ccTxnEntry/ccTxnEntrySlice";

const rootReducer = combineReducers({
  globalSettings: globalSettingsReducer,
  ui: uiReducer,
  appMethod: appMethodReducer,
  assignment: assignmentReducer,
  // pace: paceReducer, // old commented-out entry — now registered below as the new pace module
  // employeePace: employeePaceReducer,
  createAppMethod: createAppMethodReducer,
  auth: authReducer,
  callAhead: callAheadReducer,
  company: companyReducer,
  callLog: callLogReducer,
  condition: conditionReducer,
  custFlag: custFlagReducer,
  discount: discountReducer,
  employee: employeeReducer,
  flag: flagReducer,
  inventory: inventoryReducer,
  salesTaxUI: salesTaxUIReducer,
  salesTaxMapping: salesTaxMappingReducer,
  stateTaxRevenueGroup: stateTaxRevenueGroupReducer,
  priceTable: priceTableReducer,
  product: productReducer,
  unitConfig: unitConfigReducer,
  prepay: prepayReducer,
  progServ: progServReducer,
  serviceCondition: serviceConditionReducer,
  taxCode: taxCodeReducer,
  zipCode: zipCodeReducer,
  rgAccount: rgAccountReducer,
  accountMapping: accountMappingReducer,
  depositFieldMapping: depositFieldMappingReducer,
  customer: customerReducer,
  centralDocProps: centralDocPropsReducer,
  quickSend: quickSendReducer,
  serviceEta: serviceEtaReducer,
  storedTemplates: storedTemplatesReducer,
  javelin: javelinReducer,
  deposit: depositReducer,
  ckDeposit: ckDepositReducer,
  priorityService: priorityServiceReducer,
  plannedTimeOff: plannedTimeOffReducer,
  holiday: holidayReducer,
  timeCard: timeCardReducer,
  timeCardImport: timeCardImportReducer,
  timeCardPayroll: timeCardPayrollReducer,
  timeCardReports: timeCardReportsReducer,
  customerValueFilter: customerValueFilterReducer,
  productivity: productivityReducer,
  flagRule: flagRuleReducer,
  employeeAvailability: employeeAvailabilityReducer,
  sanity: sanityReducer,
  seasonIncreases: seasonIncreasesReducer,
  priceIncreaseSettings: priceIncreaseSettingsReducer,
  priceIncreaseConfig: priceIncreaseConfigReducer,
  corruptedSyncRecord: corruptedSyncRecordReducer,
  prepayConfig: prepayConfigReducer,
  upsellPriorities: upsellPrioritiesReducer,
  pace: paceReducer,
  paceAssignmentGroup: paceAssignmentGroupReducer,
  paceGroupSequence: paceGroupSequenceReducer,
  paceAssignmentPlan: paceAssignmentPlanReducer,
  paceSeasonPlan: paceSeasonPlanReducer,
  burndown: burndownReducer,
  formTemplate: formTemplateReducer,
  renewalLetters: renewalLettersReducer,
  routeNotes: routeNoteReducer,
  paceUrgent: urgentReducer,
  qboConnection: qboConnectionReducer,
  qboAccount: qboAccountReducer,
  qboVendor: qboVendorReducer,
  qboCustomer: qboCustomerReducer,
  qboEmployee: qboEmployeeReducer,
  qboPurchase: qboPurchaseReducer,
  qboJournalEntry: qboJournalEntryReducer,
  qboBalanceSheet: qboBalanceSheetReducer,
  salesTaxPosting: salesTaxPostingReducer,
  importCCTxnMapping: importCCTxnMappingReducer,
  importRow: importRowReducer,
  importPost: importPostReducer,
  importDecision: importDecisionReducer,
  ccTxnEntry: ccTxnEntryReducer,
  topic: topicReducer,
  topicDetail: topicDetailReducer,
  topicEditor: topicEditorReducer,
  knowledgeBaseWorkspace: knowledgeBaseWorkspaceReducer,
  knowledgeBaseSettings: knowledgeBaseSettingsReducer,
  claudeSession: claudeSessionReducer,
  storedImage: storedImageReducer,
  studyDeck: studyDeckReducer,
  studySection: studySectionReducer,
  studyCard: studyCardReducer,
  deckAssignment: deckAssignmentReducer,
  studySession: studySessionReducer,
  studyProgress: studyProgressReducer,
  storedPdf: storedPdfReducer,
  equipmentClass: equipmentClassReducer,
  part: partReducer,
  equipment: equipmentReducer,
  maintenanceRequest: maintenanceRequestReducer,
  maintenanceIssue: maintenanceIssueReducer,
  inboxWorkspace: inboxWorkspaceReducer,
  storedPdfPageCache: storedPdfPageCacheReducer,
  pastedImage: pastedImageReducer,
  askAway: askAwayReducer,
  claudeCards: claudeCardsReducer,
  capabilityBundle: capabilityBundleReducer,
  userCapabilities: userCapabilitiesReducer,
});

export default rootReducer;
