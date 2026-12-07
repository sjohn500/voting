import {
  ImagePlus,
  LogOut,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { AWARD_ROLES } from '../data/nominees';
import {
  clearAllEntries,
  deleteContestantProfile,
  registerContestant,
  resetBallotVotes,
  updateContestantProfile,
} from '../services/ballotService';
import { AwardRole, NOMINEE_CONSTRAINTS, Nominee } from '../types/awards';
import { cropPortraitTo3x4 } from '../utils/portraitCrop';

interface ContestantModalProps {
  isOpen: boolean;
  userId: string | null;
  userEmail: string | null;
  isAdmin: boolean;
  myEntry: Nominee | null;
  myPortraitSrc?: string;
  allNominees: Nominee[];
  onClose: () => void;
  onSignOut: () => void;
  onStatusMessage: (msg: string) => void;
}

export function ContestantModal({
  isOpen,
  userId,
  userEmail,
  isAdmin,
  myEntry,
  myPortraitSrc,
  allNominees,
  onClose,
  onSignOut,
  onStatusMessage,
}: ContestantModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [name, setName] = useState('');
  const [role, setRole] = useState<AwardRole>('male_musician');
  const [instrument, setInstrument] = useState('');
  const [bio, setBio] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [uploadedPortraitData, setUploadedPortraitData] = useState<string>('');
  const [previewSrc, setPreviewSrc] = useState<string>('');
  const [processingPhoto, setProcessingPhoto] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setUploadedPortraitData('');
    if (myEntry) {
      setName(myEntry.name);
      setRole(myEntry.role);
      setInstrument(myEntry.instrument);
      setBio(myEntry.bio);
      setImageUrl(myEntry.imageKey.startsWith('https://') ? myEntry.imageKey : '');
      setPreviewSrc(
        myPortraitSrc ||
          (myEntry.imageKey.startsWith('https://') ? myEntry.imageKey : ''),
      );
    } else {
      setName('');
      setRole('male_musician');
      setInstrument('');
      setBio('');
      setImageUrl('');
      setPreviewSrc('');
    }
  }, [isOpen, myEntry, myPortraitSrc]);

  if (!isOpen || !userId) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setProcessingPhoto(true);
    try {
      const croppedDataUrl = await cropPortraitTo3x4(file);
      setUploadedPortraitData(croppedDataUrl);
      setPreviewSrc(croppedDataUrl);
      setImageUrl('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process photo.');
    } finally {
      setProcessingPhoto(false);
    }
  };

  const handleImageUrlChange = (val: string) => {
    setImageUrl(val);
    if (val.trim().startsWith('https://')) {
      setUploadedPortraitData('');
      setPreviewSrc(val.trim());
    } else if (!uploadedPortraitData) {
      setPreviewSrc('');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim() || !instrument.trim() || !bio.trim()) {
      setError('Please enter your name, the instrument or role you play, and your bio.');
      return;
    }

    const hasExistingPhoto = Boolean(myEntry);
    const hasNewUpload = Boolean(uploadedPortraitData);
    const hasHttpsUrl = imageUrl.trim().startsWith('https://');

    if (!hasExistingPhoto && !hasNewUpload && !hasHttpsUrl) {
      setError('Please upload your portrait picture or paste an https:// photo link.');
      return;
    }

    setSubmitting(true);
    try {
      if (myEntry) {
        await updateContestantProfile(myEntry, {
          name,
          role,
          instrument,
          bio,
          imageUrl: hasHttpsUrl ? imageUrl : undefined,
          portraitData: hasNewUpload ? uploadedPortraitData : undefined,
        });
        onStatusMessage(`Updated contestant profile for ${name.trim()}.`);
      } else {
        await registerContestant({
          ownerId: userId,
          name,
          role,
          instrument,
          bio,
          imageUrl: hasHttpsUrl ? imageUrl : undefined,
          portraitData: hasNewUpload ? uploadedPortraitData : undefined,
        });
        onStatusMessage(`${name.trim()} is now live for public voting.`);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save contestant profile.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleWithdraw = async () => {
    if (!myEntry) return;
    setSubmitting(true);
    setError(null);
    try {
      await deleteContestantProfile(myEntry.id);
      onStatusMessage(`Removed ${myEntry.name} from the ballot.`);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to withdraw entry.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleClearAll = async () => {
    setSubmitting(true);
    setError(null);
    try {
      await clearAllEntries(allNominees);
      onStatusMessage('Cleared all contestant entries from the ballot.');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to clear entries.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetScores = async () => {
    setSubmitting(true);
    setError(null);
    try {
      await resetBallotVotes(allNominees);
      onStatusMessage('All contestant scores reset to 0.');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reset scores.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#05071A]/85 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="contestant-modal-title"
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-[#13194D] border border-[#252D6B] rounded-2xl p-6 space-y-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#252D6B] pb-4">
          <div>
            <h2
              id="contestant-modal-title"
              className="font-display text-2xl font-bold text-[#F8FAFC]"
            >
              {myEntry ? 'Your Contestant Profile' : 'Register as a Contestant'}
            </h2>
            <p className="text-xs text-[#CBD5E1] mt-1">
              Signed in as {userEmail} · Add your picture, name, role, instrument, and bio
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close contestant account window"
            className="p-1.5 rounded-lg text-[#CBD5E1] hover:text-white hover:bg-[#1E266B] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {myEntry && (
          <div className="bg-[#0A0E2E] border border-[#FBBF24]/35 rounded-xl px-4 py-3 flex items-center justify-between gap-4">
            <span className="text-xs text-[#CBD5E1]">Your current live score</span>
            <span className="font-mono text-lg font-bold tabular-nums text-[#FBBF24]">
              {myEntry.votes.toLocaleString()} votes
            </span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-start">
            <div className="sm:col-span-4">
              <span className="block text-xs font-semibold text-[#E2E8F0] mb-1.5">
                Hexagon Portrait Preview
              </span>
              <div className="aspect-[3/4] w-full rounded-xl bg-[#0A0E2E] border border-[#252D6B] flex items-center justify-center p-2">
                {previewSrc ? (
                  <div className="w-full h-full p-[2px] hex-frame bg-gradient-to-b from-[#FDE68A] via-[#F59E0B] to-[#B45309]">
                    <div className="w-full h-full hex-frame overflow-hidden bg-[#0F1440]">
                      <img
                        src={previewSrc}
                        alt="Contestant portrait preview"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover object-top"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="p-4 text-center space-y-2">
                    <ImagePlus className="w-6 h-6 text-[#FBBF24] mx-auto" aria-hidden="true" />
                    <p className="text-[11px] text-[#CBD5E1]">
                      Auto-framed in golden hexagon
                    </p>
                  </div>
                )}
              </div>
            </div>

            <div className="sm:col-span-8 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#E2E8F0] mb-1.5">
                  Upload Your Picture
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={processingPhoto}
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full min-h-[42px] px-4 py-2 rounded-lg bg-[#0A0E2E] border border-[#252D6B] hover:border-[#FBBF24] text-xs font-semibold text-[#F8FAFC] flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                >
                  <ImagePlus className="w-4 h-4 text-[#FBBF24]" aria-hidden="true" />
                  <span>
                    {processingPhoto
                      ? 'Framing portrait…'
                      : previewSrc
                        ? 'Choose a Different Photo'
                        : 'Upload Photo from Device'}
                  </span>
                </button>
              </div>

              <div>
                <label
                  htmlFor="contestant-photo-url"
                  className="block text-xs font-semibold text-[#E2E8F0] mb-1.5"
                >
                  Or Paste Photo Link (https://)
                </label>
                <input
                  id="contestant-photo-url"
                  type="url"
                  maxLength={NOMINEE_CONSTRAINTS.IMAGE_KEY_MAX}
                  value={imageUrl}
                  onChange={(e) => handleImageUrlChange(e.target.value)}
                  placeholder="https://example.com/my-portrait.jpg"
                  className="w-full px-3 py-2 text-sm bg-[#0A0E2E] border border-[#252D6B] rounded-lg text-[#F8FAFC] placeholder:text-[#64748B] focus:outline-none focus:border-[#FBBF24]"
                />
              </div>

              <div>
                <label
                  htmlFor="contestant-name"
                  className="block text-xs font-semibold text-[#E2E8F0] mb-1.5"
                >
                  Full / Stage Name
                </label>
                <input
                  id="contestant-name"
                  type="text"
                  maxLength={NOMINEE_CONSTRAINTS.NAME_MAX}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Devon Brooks"
                  className="w-full px-3 py-2 text-sm bg-[#0A0E2E] border border-[#252D6B] rounded-lg text-[#F8FAFC] placeholder:text-[#64748B] focus:outline-none focus:border-[#FBBF24]"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="contestant-role"
                className="block text-xs font-semibold text-[#E2E8F0] mb-1.5"
              >
                Award Role / Category
              </label>
              <select
                id="contestant-role"
                value={role}
                onChange={(e) => setRole(e.target.value as AwardRole)}
                className="w-full px-3 py-2 text-sm bg-[#0A0E2E] border border-[#252D6B] rounded-lg text-[#F8FAFC] focus:outline-none focus:border-[#FBBF24]"
              >
                {AWARD_ROLES.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.fullTitle}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="contestant-instrument"
                className="block text-xs font-semibold text-[#E2E8F0] mb-1.5"
              >
                Instrument You Play
              </label>
              <input
                id="contestant-instrument"
                type="text"
                maxLength={NOMINEE_CONSTRAINTS.INSTRUMENT_MAX}
                value={instrument}
                onChange={(e) => setInstrument(e.target.value)}
                placeholder="e.g. 5-String Bass Guitar / Acoustic Drums"
                className="w-full px-3 py-2 text-sm bg-[#0A0E2E] border border-[#252D6B] rounded-lg text-[#F8FAFC] placeholder:text-[#64748B] focus:outline-none focus:border-[#FBBF24]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="contestant-bio"
              className="block text-xs font-semibold text-[#E2E8F0] mb-1.5"
            >
              Artist Bio
            </label>
            <textarea
              id="contestant-bio"
              rows={3}
              maxLength={NOMINEE_CONSTRAINTS.BIO_MAX}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Tell voters about your sound, musical background, and performances..."
              className="w-full px-3 py-2 text-sm bg-[#0A0E2E] border border-[#252D6B] rounded-lg text-[#F8FAFC] placeholder:text-[#64748B] focus:outline-none focus:border-[#FBBF24]"
            />
          </div>

          {error && <p className="text-xs text-rose-300">{error}</p>}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#252D6B]">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onSignOut}
                className="px-3 py-2 rounded-lg text-xs font-medium border border-[#252D6B] text-[#CBD5E1] hover:text-white flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Sign Out</span>
              </button>

              {myEntry && (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleWithdraw}
                  className="px-3 py-2 rounded-lg text-xs font-medium border border-rose-500/40 text-rose-300 hover:bg-rose-500/10 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Withdraw</span>
                </button>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting || processingPhoto}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#2563EB] text-white hover:bg-[#3B82F6] flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              {myEntry ? (
                <>
                  <Save className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{submitting ? 'Saving…' : 'Save Changes'}</span>
                </>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{submitting ? 'Joining…' : 'Publish My Profile'}</span>
                </>
              )}
            </button>
          </div>
        </form>

        {isAdmin && allNominees.length > 0 && (
          <div className="pt-4 border-t border-[#252D6B] space-y-3">
            <p className="text-xs font-semibold text-[#FBBF24]">Organizer Controls</p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={handleResetScores}
                className="px-3.5 py-2 rounded-lg text-xs font-medium border border-[#252D6B] text-[#CBD5E1] hover:text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Reset All Scores to 0</span>
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleClearAll}
                className="px-3.5 py-2 rounded-lg text-xs font-medium border border-rose-500/40 text-rose-300 hover:bg-rose-500/10 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Clear All Entries</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
