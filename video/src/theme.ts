import { loadFont as loadDisplay } from '@remotion/google-fonts/BricolageGrotesque';
import { loadFont as loadSans } from '@remotion/google-fonts/Geist';
import { loadFont as loadMono } from '@remotion/google-fonts/JetBrainsMono';

// Two voices: what people say about a change is set in the display face
// (Bricolage Grotesque), on paper; what the build says is set in mono on ink.
export const display = loadDisplay('normal', { weights: ['500', '700'], subsets: ['latin'] }).fontFamily;
export const mono = loadMono('normal', { weights: ['400', '500', '700'], subsets: ['latin'] }).fontFamily;
export const sans = loadSans('normal', { weights: ['400', '500', '600', '700'], subsets: ['latin'] }).fontFamily;

export const c = {
  ink: '#0A0D0C',
  surface: '#111715',
  raised: '#18201D',
  line: '#26332E',
  paper: '#F1EEE6',
  paperEdge: '#D9D4C7',
  inkOnPaper: '#161A18',
  muted: '#8B968F',
  dim: '#55615B',
  ok: '#C6F35E',
  okInk: '#1E7A46',
  bad: '#FF5C4D',
  changed: '#FFB547',
};

export const FPS = 30;
export const WIDTH = 1920;
export const HEIGHT = 1080;
