/**
 * The only door between the interface and the data, online version.
 * tools/build-online.ps1 puts this file in place of assets/js/api.js, so the pages stay the same.
 */
import * as auth from './backend-supabase/auth.js';
import * as members from './backend-supabase/members.js';
import * as admin from './backend-supabase/admin.js';
import * as gallery from './backend-supabase/gallery.js';
import * as posts from './backend-supabase/posts.js';
import * as safety from './backend-supabase/safety.js';
import { guessMapping } from './backend/importer.js';

export const api = {
  auth: {
    login: auth.login, logout: auth.logout, register: auth.register, verifyEmail: auth.verifyEmail, resendCode: auth.resendCode, submitIdCard: auth.submitIdCard,
    findByStudentId: auth.findByStudentId, startClaim: auth.startClaim, verifyClaim: auth.verifyClaim, completeClaim: auth.completeClaim, requestClaimHelp: auth.requestClaimHelp,
    startDeletion: auth.startDeletion, finishDeletion: auth.finishDeletion, requestDeletionHelp: auth.requestDeletionHelp,
    startReset: auth.startReset, verifyReset: auth.verifyReset, completeReset: auth.completeReset, changePassword: auth.changePassword, publicOptions: auth.publicOptions,
  },
  members: {
    me: members.me, updateMe: members.updateMe, updateVisibility: members.updateVisibility,
    directory: members.directory, filterOptions: members.filterOptions, profile: members.profile, groups: members.groups, home: members.home,
    exportDirectory: members.exportDirectory, formOptions: members.formOptions, addOption: members.addOption,
    requestDeletion: members.requestDeletion, cancelDeletion: members.cancelDeletion, deactivateMe: members.deactivateMe,
  },
  admin: {
    stats: admin.stats, listMembers: admin.listMembers, getMember: admin.getMember, saveMember: admin.saveMember, setStatus: admin.setStatus, setWhatsApp: admin.setWhatsApp,
    deleteMember: admin.deleteMember, exportMembers: admin.exportMembers, memberCv: admin.memberCv, recordCv: admin.recordCv, filterLabels: admin.FILTER_LABEL, listRequests: admin.listRequests, reviewRegistration: admin.reviewRegistration, askNewCard: admin.askNewCard, resolveRequest: admin.resolveRequest,
    listCancelled: admin.listCancelled, removeCancelled: admin.removeCancelled, reopenRequest: admin.reopenRequest, reconfirmRequest: admin.reconfirmRequest, noticeState: admin.noticeState,
    guessMapping, previewImport: admin.previewImport, commitImport: admin.commitImport,
    duplicates: admin.duplicates, mergeMembers: admin.mergeMembers, dismissDuplicate: admin.dismissDuplicate,
    listBatches: admin.listBatches, saveBatch: admin.saveBatch, deleteBatch: admin.deleteBatch,
    listCompanies: admin.listCompanies, saveCompany: admin.saveCompany, deleteCompany: admin.deleteCompany,
    listEntries: admin.listEntries, renameEntry: admin.renameEntry, deleteEntry: admin.deleteEntry,
    nameGroups: admin.nameGroups, combineNames: admin.combineNames, keepApart: admin.keepApart, undoAlias: admin.undoAlias,
    listUsers: admin.listUsers, setRole: admin.setRole, findPeople: admin.findPeople, listPlanned: admin.listPlanned, planRole: admin.planRole, getSettings: admin.getSettings, saveSettings: admin.saveSettings, auditLog: admin.auditLog,
  },
  gallery: {
    albums: gallery.albums, album: gallery.album, highlights: gallery.highlights, send: gallery.sendPhotos, withdraw: gallery.withdraw, askRemoval: gallery.askRemoval,
    manage: gallery.manage, decide: gallery.decide, saveAlbum: gallery.saveAlbum, deleteAlbum: gallery.deleteAlbum, removePhoto: gallery.removePhoto,
  },
  posts: { list: posts.list, save: posts.savePost, remove: posts.deletePost },
  safety: { acceptTerms: safety.acceptTerms, block: safety.block, unblock: safety.unblock, blocked: safety.blocked, report: safety.report, reports: safety.reports, decide: safety.decide },
  /** The pages ask whether real records from the workbooks are open. Online there is no such thing. */
  local: { status: () => ({ open: false, loaded: false }) },
};
