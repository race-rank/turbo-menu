import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { firestore } from '@/lib/firebase';
import { THEME_DOC_ID, parseThemeDoc, type SeasonalTheme } from '@/services/seasonalTheme';

const themeRef = () => doc(firestore, 'menu', THEME_DOC_ID);

/** One small public read per visit. A missing document means no theme. */
export const getSeasonalTheme = async (): Promise<SeasonalTheme> => {
  const snapshot = await getDoc(themeRef());
  return snapshot.exists() ? parseThemeDoc(snapshot.data()) : null;
};

/** Admin only; the rules refuse anyone else. */
export const setChristmasTheme = (on: boolean): Promise<void> =>
  setDoc(themeRef(), { christmas: on, updatedAt: serverTimestamp() });
