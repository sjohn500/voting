import {
  collection,
  doc,
  getDoc,
  increment,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { AwardRole, NOMINEE_CONSTRAINTS, Nominee } from '../types/awards';

export async function castPublicVote(nominee: Nominee): Promise<void> {
  const nomineeRef = doc(db, 'nominees', nominee.id);
  try {
    await updateDoc(nomineeRef, {
      votes: increment(1),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `nominees/${nominee.id}`);
  }
}

export async function registerContestant(input: {
  ownerId: string;
  name: string;
  role: AwardRole;
  instrument: string;
  bio: string;
  imageUrl?: string;
  portraitData?: string;
}): Promise<string> {
  const trimmedName = input.name.trim().slice(0, NOMINEE_CONSTRAINTS.NAME_MAX);
  const trimmedInstrument = input.instrument
    .trim()
    .slice(0, NOMINEE_CONSTRAINTS.INSTRUMENT_MAX);
  const trimmedBio = input.bio.trim().slice(0, NOMINEE_CONSTRAINTS.BIO_MAX);

  if (!trimmedName || !trimmedInstrument || !trimmedBio) {
    throw new Error('Please fill in your name, instrument, and biography.');
  }

  const slugBase = trimmedName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 36);
  const nomineeId = `${slugBase || 'artist'}-${Date.now().toString(36)}`.slice(
    0,
    NOMINEE_CONSTRAINTS.ID_MAX,
  );

  if (!NOMINEE_CONSTRAINTS.ID_PATTERN.test(nomineeId)) {
    throw new Error('Generated contestant ID failed validation.');
  }

  let imageKey = '';
  if (input.portraitData) {
    imageKey = `portrait:${nomineeId}`;
  } else if (input.imageUrl && input.imageUrl.trim().startsWith('https://')) {
    imageKey = input.imageUrl.trim().slice(0, NOMINEE_CONSTRAINTS.IMAGE_KEY_MAX);
  } else {
    throw new Error('Please upload a portrait photo or provide a valid https:// photo URL.');
  }

  try {
    const batch = writeBatch(db);
    const nomineeRef = doc(collection(db, 'nominees'), nomineeId);
    batch.set(nomineeRef, {
      id: nomineeId,
      ownerId: input.ownerId,
      name: trimmedName,
      role: input.role,
      instrument: trimmedInstrument,
      bio: trimmedBio,
      imageKey,
      votes: 0,
      isActive: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (input.portraitData) {
      const portraitRef = doc(db, 'nomineePortraits', nomineeId);
      batch.set(portraitRef, {
        nomineeId,
        ownerId: input.ownerId,
        imageData: input.portraitData,
        isActive: true,
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return nomineeId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `nominees/${nomineeId}`);
  }
}

export async function updateContestantProfile(
  nominee: Nominee,
  input: {
    name: string;
    role: AwardRole;
    instrument: string;
    bio: string;
    imageUrl?: string;
    portraitData?: string;
  },
): Promise<void> {
  const trimmedName = input.name.trim().slice(0, NOMINEE_CONSTRAINTS.NAME_MAX);
  const trimmedInstrument = input.instrument
    .trim()
    .slice(0, NOMINEE_CONSTRAINTS.INSTRUMENT_MAX);
  const trimmedBio = input.bio.trim().slice(0, NOMINEE_CONSTRAINTS.BIO_MAX);

  if (!trimmedName || !trimmedInstrument || !trimmedBio) {
    throw new Error('Please fill in your name, instrument, and biography.');
  }

  let imageKey = nominee.imageKey;
  if (input.portraitData) {
    imageKey = `portrait:${nominee.id}`;
  } else if (input.imageUrl && input.imageUrl.trim().startsWith('https://')) {
    imageKey = input.imageUrl.trim().slice(0, NOMINEE_CONSTRAINTS.IMAGE_KEY_MAX);
  }

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'nominees', nominee.id), {
      name: trimmedName,
      role: input.role,
      instrument: trimmedInstrument,
      bio: trimmedBio,
      imageKey,
      isActive: true,
      updatedAt: serverTimestamp(),
    });

    if (input.portraitData) {
      batch.set(doc(db, 'nomineePortraits', nominee.id), {
        nomineeId: nominee.id,
        ownerId: nominee.ownerId,
        imageData: input.portraitData,
        isActive: true,
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `nominees/${nominee.id}`);
  }
}

export async function deleteContestantProfile(nomineeId: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'nominees', nomineeId));
    const portraitRef = doc(db, 'nomineePortraits', nomineeId);
    const portraitSnap = await getDoc(portraitRef);
    if (portraitSnap.exists()) {
      batch.delete(portraitRef);
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `nominees/${nomineeId}`);
  }
}

export async function clearAllEntries(nominees: Nominee[]): Promise<void> {
  if (nominees.length === 0) return;
  try {
    const batch = writeBatch(db);
    for (const nominee of nominees) {
      batch.delete(doc(db, 'nominees', nominee.id));
      if (nominee.imageKey.startsWith('portrait:')) {
        batch.delete(doc(db, 'nomineePortraits', nominee.id));
      }
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'nominees');
  }
}

export async function resetBallotVotes(nominees: Nominee[]): Promise<void> {
  if (nominees.length === 0) return;
  try {
    const batch = writeBatch(db);
    for (const nominee of nominees) {
      batch.update(doc(db, 'nominees', nominee.id), {
        votes: 0,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'nominees');
  }
}
