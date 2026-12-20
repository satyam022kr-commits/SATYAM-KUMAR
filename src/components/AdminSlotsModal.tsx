import React, { useState } from 'react';
import {
  Shield,
  ShieldAlert,
  CheckCircle,
  Trash2,
  Key,
  Info,
  X,
  Smartphone,
  Power,
  Lock,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { setAdminSlot, removeAdminSlot, toggleAdminSlotStatus } from '../services/db';
import { openWhatsAppShare, getAppBaseUrl } from '../services/shareService';

interface AdminSlotsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AdminSlotsModal: React.FC<AdminSlotsModalProps> = ({ isOpen, onClose }) => {
  const { adminRecords, activeAdminSlot, userProfile, refreshAdminRecords, isSuperAdmin } = useAuth();
  const [editingSlot, setEditingSlot] = useState<number | null>(null);
  const [uidInput, setUidInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [nameInput, setNameInput] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [designationInput, setDesignationInput] = useState('');
  const [statusMessage, setStatusMessage] = useState<{ text: string; isError: boolean } | null>(null);
  const [confirmRemoveSlot, setConfirmRemoveSlot] = useState<{ id: string; uid: string; slot: number } | null>(null);

  if (!isOpen) return null;

  const handleOpenAssign = (slot: number) => {
    if (!isSuperAdmin) {
      setStatusMessage({
        text: 'Only Founder & Super Admin Aryan Raj (Sonu) can assign or modify Admin slots.',
        isError: true,
      });
      return;
    }
    const existing = adminRecords.find((r) => r.slot === slot);
    if (existing) {
      setUidInput(existing.uid === `slot_${slot}` ? '' : existing.uid);
      setEmailInput(existing.email);
      setNameInput(existing.displayName);
      setPhoneInput(existing.phone || '');
      setDesignationInput(existing.designation || '');
    } else {
      setUidInput('');
      setEmailInput('');
      setPhoneInput('');
      if (slot === 1) {
        setNameInput('Aryan Raj (Sonu)');
        setEmailInput('satyam022kr@gmail.com');
        setDesignationInput('Founder & Super Admin');
      } else if (slot === 2) {
        setNameInput('Principal Sir');
        setDesignationInput('Principal Sir – Full Admin Access');
      } else {
        setNameInput('Authorized Teacher');
        setDesignationInput('Authorized Teacher – Full Admin Access');
      }
    }
    setEditingSlot(slot);
    setStatusMessage(null);
  };

  const handleSaveSlot = async (slot: 1 | 2 | 3) => {
    if (!isSuperAdmin) {
      setStatusMessage({ text: 'Only Founder can authorize admin accounts.', isError: true });
      return;
    }
    if (!emailInput.trim() || !nameInput.trim()) {
      setStatusMessage({ text: 'Authorized Google Email and Full Name are required.', isError: true });
      return;
    }

    try {
      await setAdminSlot(
        slot,
        uidInput.trim(),
        emailInput.trim(),
        nameInput.trim(),
        designationInput.trim() || (slot === 2 ? 'Principal Sir – Full Admin Access' : 'Authorized Teacher – Full Admin Access'),
        userProfile?.displayName || 'Aryan Raj (Sonu)',
        phoneInput.trim(),
        'active'
      );
      await refreshAdminRecords();
      setEditingSlot(null);
      setStatusMessage({
        text: `Admin Slot ${slot} saved & activated! They can now sign in with Google (${emailInput.trim().toLowerCase()}) from mobile or desktop.`,
        isError: false,
      });
    } catch (e: any) {
      setStatusMessage({ text: 'Error updating admin slot: ' + (e?.message || 'Permission denied'), isError: true });
    }
  };

  const handleToggleStatus = async (docId: string, uid: string, slot: number, currentStatus: string | undefined) => {
    if (!isSuperAdmin) {
      setStatusMessage({ text: 'Only Founder & Super Admin can activate or deactivate admin accounts.', isError: true });
      return;
    }
    if (slot === 1) {
      setStatusMessage({ text: 'Slot 1 (Founder & Super Admin – Aryan Raj) must always remain active.', isError: true });
      return;
    }
    const nextStatus = currentStatus === 'inactive' ? 'active' : 'inactive';
    try {
      await toggleAdminSlotStatus(docId, slot, nextStatus, userProfile?.displayName || 'Founder', uid);
      await refreshAdminRecords();
      setStatusMessage({
        text: `Admin Slot ${slot} is now ${nextStatus.toUpperCase()}.`,
        isError: false,
      });
    } catch (e: any) {
      setStatusMessage({ text: 'Error changing status: ' + (e?.message || 'Permission denied'), isError: true });
    }
  };

  const handleExecuteRemove = async () => {
    if (!confirmRemoveSlot) return;
    const { id, uid, slot } = confirmRemoveSlot;
    if (!isSuperAdmin || slot === 1) {
      setConfirmRemoveSlot(null);
      return;
    }
    try {
      await removeAdminSlot(id, slot, userProfile?.displayName || 'Founder & Super Admin', uid);
      await refreshAdminRecords();
      setStatusMessage({ text: `Revoked Admin privileges for Slot ${slot}.`, isError: false });
    } catch (e: any) {
      setStatusMessage({ text: 'Error removing admin: ' + (e?.message || 'Permission denied'), isError: true });
    } finally {
      setConfirmRemoveSlot(null);
    }
  };

  const slots = [1, 2, 3];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full border border-slate-200 overflow-hidden my-8">
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-950 via-blue-900 to-indigo-950 text-white p-6 relative">
          <button
            onClick={onClose}
            className="absolute top-5 right-5 text-blue-200 hover:text-white p-1 rounded-lg hover:bg-white/10 transition"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-3">
            <div className="p-3 bg-amber-500/20 text-amber-300 rounded-xl border border-amber-500/30">
              <Shield className="w-7 h-7" />
            </div>
            <div>
              <h2 className="text-xl font-bold flex items-center gap-2">
                Three Authorized Admin Accounts
                <span className="text-xs bg-amber-400 text-slate-950 px-2 py-0.5 rounded-full font-bold">
                  Strict Security
                </span>
              </h2>
              <p className="text-xs text-blue-200 mt-0.5">
                Stepping Stone Academy • Enforces strictly 3 authorized Admins with Founder control
              </p>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-6 max-h-[75vh] overflow-y-auto">
          {/* Info Banner */}
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 flex items-start gap-3 text-xs text-amber-900">
            <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold">Security Policy:</span> Only 3 approved Admin accounts can ever exist. No public Admin registration is possible. Only Founder <strong>Aryan Raj (Sonu)</strong> can authorize, edit, activate, or deactivate Admin accounts.
            </div>
          </div>

          {!isSuperAdmin && (
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 flex items-center gap-2.5 text-xs text-blue-900">
              <Lock className="w-4 h-4 text-blue-700 shrink-0" />
              <span>
                You are signed in as <strong>Slot {activeAdminSlot} Admin</strong>. Viewing active admin roles is permitted; only Founder &amp; Super Admin can modify admin slots.
              </span>
            </div>
          )}

          {statusMessage && (
            <div
              className={`p-3 rounded-lg text-xs font-medium flex items-center gap-2 ${
                statusMessage.isError
                  ? 'bg-rose-50 text-rose-800 border border-rose-200'
                  : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              }`}
            >
              {statusMessage.isError ? (
                <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
              ) : (
                <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
              )}
              <span>{statusMessage.text}</span>
            </div>
          )}

          {/* Inline Remove Confirmation */}
          {confirmRemoveSlot && (
            <div className="p-4 bg-rose-50 border border-rose-300 rounded-xl text-xs space-y-3">
              <div className="font-bold text-rose-900">
                Confirm Revoking Admin Slot {confirmRemoveSlot.slot}?
              </div>
              <p className="text-rose-800">
                This will immediately revoke Admin Dashboard access for Slot {confirmRemoveSlot.slot}. You can re-assign another authorized account later.
              </p>
              <div className="flex justify-end gap-2">
                <button
                  onClick={() => setConfirmRemoveSlot(null)}
                  className="px-3 py-1.5 bg-white border border-slate-300 text-slate-700 rounded-lg font-semibold"
                >
                  Cancel
                </button>
                <button
                  onClick={handleExecuteRemove}
                  className="px-3.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-bold"
                >
                  Revoke Access
                </button>
              </div>
            </div>
          )}

          {/* 3 Slots */}
          <div className="space-y-4">
            {slots.map((slotNum) => {
              const record = adminRecords.find((r) => r.slot === slotNum);
              const isCurrentSessionSlot = activeAdminSlot === slotNum;
              const isActive = record?.status !== 'inactive';

              const roleTitle =
                slotNum === 1
                  ? 'Founder & Super Admin – Aryan Raj (Sonu)'
                  : slotNum === 2
                  ? 'Principal Sir – Full Admin Access'
                  : 'Authorized Teacher – Full Admin Access';

              return (
                <div
                  key={slotNum}
                  className={`border rounded-xl p-4 transition ${
                    record
                      ? isActive
                        ? 'border-blue-200 bg-blue-50/40'
                        : 'border-amber-200 bg-amber-50/30 opacity-85'
                      : 'border-dashed border-slate-300 bg-slate-50'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div
                        className={`w-9 h-9 rounded-lg flex items-center justify-center font-bold text-sm shrink-0 ${
                          slotNum === 1
                            ? 'bg-blue-950 text-amber-300 border border-amber-400/40 shadow-xs'
                            : record
                            ? isActive
                              ? 'bg-blue-700 text-white'
                              : 'bg-slate-400 text-white'
                            : 'bg-slate-200 text-slate-500'
                        }`}
                      >
                        {slotNum}
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="font-bold text-slate-900 text-sm">
                            Slot {slotNum}: {roleTitle}
                          </h4>
                          {record && (
                            <span
                              className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                                isActive
                                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                  : 'bg-rose-100 text-rose-800 border border-rose-300'
                              }`}
                            >
                              {isActive ? 'ACTIVE' : 'DEACTIVATED'}
                            </span>
                          )}
                          {isCurrentSessionSlot && (
                            <span className="text-[10px] bg-blue-100 text-blue-900 px-2 py-0.5 rounded-full font-bold">
                              You
                            </span>
                          )}
                        </div>

                        {record ? (
                          <div className="text-xs text-slate-600 space-y-1 mt-1">
                            <div>
                              <span className="font-semibold text-slate-800">{record.displayName}</span> • {record.email}
                              {record.phone && <span className="ml-2 text-slate-500">• {record.phone}</span>}
                            </div>
                            <div className="font-mono text-[11px] text-slate-500 flex items-center gap-1">
                              <Key className="w-3 h-3 text-slate-400" />
                              ID / UID: {record.uid || record.id}
                            </div>
                          </div>
                        ) : (
                          <p className="text-xs text-slate-400 mt-0.5 italic">
                            Slot currently unassigned. {isSuperAdmin ? 'Click Assign Admin to authorize.' : ''}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0 self-end sm:self-center">
                      {isSuperAdmin && record && slotNum !== 1 && (
                        <button
                          onClick={() => handleToggleStatus(record.id, record.uid, slotNum, record.status)}
                          className={`flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition ${
                            isActive
                              ? 'bg-amber-50 text-amber-700 border-amber-300 hover:bg-amber-100'
                              : 'bg-emerald-50 text-emerald-700 border-emerald-300 hover:bg-emerald-100'
                          }`}
                          title={isActive ? 'Deactivate this admin account' : 'Reactivate this admin account'}
                        >
                          <Power className="w-3 h-3" />
                          <span>{isActive ? 'Deactivate' : 'Activate'}</span>
                        </button>
                      )}

                      {isSuperAdmin && record && (
                        <button
                          onClick={() => {
                            const baseUrl = getAppBaseUrl();
                            openWhatsAppShare(
                              `Hello ${record.displayName},\n\nHere is your secure Admin Portal link for STEPPING STONE ACADEMY (Slot ${slotNum}: ${roleTitle}):\n👉 ${baseUrl}\n\nOpen on your phone and tap "Sign In" using your authorized Google email (${record.email})${record.phone ? ` or Mobile OTP (${record.phone})` : ''}.`,
                              baseUrl
                            );
                          }}
                          className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 transition"
                          title="Send mobile login link via WhatsApp"
                        >
                          <Smartphone className="w-4 h-4" />
                        </button>
                      )}

                      {isSuperAdmin && (
                        <button
                          onClick={() => handleOpenAssign(slotNum)}
                          className="px-3 py-1.5 text-xs font-semibold bg-white border border-slate-200 hover:border-blue-300 hover:bg-blue-50 text-blue-700 rounded-lg shadow-2xs transition"
                        >
                          {record ? 'Edit / Rotate' : 'Assign Admin'}
                        </button>
                      )}

                      {isSuperAdmin && record && slotNum !== 1 && (
                        <button
                          onClick={() => setConfirmRemoveSlot({ id: record.id, uid: record.uid, slot: slotNum })}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                          title="Revoke Admin Access"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Inline Edit Form for this slot */}
                  {editingSlot === slotNum && isSuperAdmin && (
                    <div className="mt-4 pt-4 border-t border-slate-200 space-y-3 bg-white p-4 rounded-xl border shadow-xs">
                      <h5 className="font-bold text-xs text-slate-900 flex items-center justify-between">
                        <span>Configure Slot {slotNum} — {roleTitle}</span>
                        <span className="text-[10px] text-slate-400 font-normal">Google Email Required</span>
                      </h5>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        <div>
                          <label className="block text-slate-700 font-medium mb-1">
                            Admin Full Name *
                          </label>
                          <input
                            type="text"
                            value={nameInput}
                            onChange={(e) => setNameInput(e.target.value)}
                            placeholder={slotNum === 1 ? 'Aryan Raj (Sonu)' : slotNum === 2 ? 'Principal Sir' : 'Teacher Name'}
                            className="w-full px-3 py-1.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-slate-700 font-medium mb-1">
                            Designation / Official Title
                          </label>
                          <input
                            type="text"
                            value={designationInput}
                            onChange={(e) => setDesignationInput(e.target.value)}
                            placeholder={roleTitle}
                            className="w-full px-3 py-1.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-slate-700 font-medium mb-1">
                            Authorized Google Email *
                          </label>
                          <input
                            type="email"
                            value={emailInput}
                            onChange={(e) => setEmailInput(e.target.value)}
                            placeholder="principal.name@gmail.com"
                            className="w-full px-3 py-1.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-slate-700 font-medium mb-1">
                            Mobile Number (+91 OTP Login &amp; WhatsApp)
                          </label>
                          <input
                            type="tel"
                            value={phoneInput}
                            onChange={(e) => setPhoneInput(e.target.value)}
                            placeholder="e.g. 9876543210"
                            className="w-full px-3 py-1.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-slate-700 font-medium mb-1">
                            Firebase User UID (Optional — auto-verified via Google Email on mobile sign-in)
                          </label>
                          <input
                            type="text"
                            value={uidInput}
                            onChange={(e) => setUidInput(e.target.value)}
                            placeholder="Leave blank to authorize via Google Email, or paste Firebase UID"
                            className="w-full px-3 py-1.5 border border-slate-300 rounded-lg font-mono text-[11px] focus:ring-2 focus:ring-blue-500 outline-none"
                          />
                        </div>
                      </div>

                      <div className="flex justify-end gap-2 pt-2">
                        <button
                          onClick={() => setEditingSlot(null)}
                          className="px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-lg"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={() => handleSaveSlot(slotNum as 1 | 2 | 3)}
                          className="px-4 py-1.5 text-xs font-semibold bg-blue-900 hover:bg-blue-800 text-white rounded-lg shadow-sm"
                        >
                          Save Slot {slotNum}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Principal Sir Mobile Login Instructions Card */}
          <div className="bg-gradient-to-br from-blue-50 to-indigo-50 border border-blue-200 rounded-2xl p-4.5 space-y-2.5">
            <div className="flex items-center gap-2 text-blue-950 font-bold text-xs">
              <Smartphone className="w-4 h-4 text-blue-700" />
              <span>Principal Sir Mobile Login Guide:</span>
            </div>
            <p className="text-xs text-slate-700 leading-relaxed">
              Principal Sir can log in securely from his own Android smartphone or tablet without needing a computer:
            </p>
            <ol className="text-xs text-slate-600 space-y-1.5 pl-2 list-decimal list-inside">
              <li>Open the school app or permanent link on mobile.</li>
              <li>Tap <strong>Sign In</strong> in the top header.</li>
              <li>Sign in with his authorized Google email OR <strong>+91 Mobile OTP</strong> configured in <strong>Admin Slot 2</strong>.</li>
              <li>Cloud Firestore rules instantly verify his active Slot 2 authorization and unlock full admin controls.</li>
            </ol>
          </div>
        </div>

        {/* Footer */}
        <div className="bg-slate-100 px-6 py-4 border-t border-slate-200 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition shadow-sm"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
