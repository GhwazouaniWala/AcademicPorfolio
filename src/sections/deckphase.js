// The project deck's timeline, shared by the scroll controller and the 3D scene (no Three.js here).
// x is the place in the whole section: x = i + c means project i, c ∈ [0,1) of the way through it.
//   −INTRO … 0    bird's-eye over the table, every card lying there; from −RISE the first card gets up
//   within a project (c):
//     0 – in      the hand-over ends: this card finishes getting up while the one before lies down
//     in – flip   the front is held: its proof plays (gl/cardproof.js)
//     flip – back the card turns itself over; the camera only drifts
//     back – deal its three steps on the diagram, the camera panning from one to the next
//     deal – 1    the hand-over starts: this card lies down while the next one gets up
//   N … N+OUTRO   the last card lies down and the camera climbs back to the bird's-eye
// So between two projects the camera stays in front and the cards do the moving (7 Dec 2026: "make the transition
// between projects smoother"). The text changes at the whole numbers, in the middle of each hand-over.
import { PHONE } from '../gl/support.js';
// phones: the fronts only. No turning over and no steps (they didn't fit the screen); the diagram is in the case study
export const FLIPS = !PHONE;
export const PH = FLIPS ? { in: .13, flip: .37, back: .49, deal: .87 } : { in: .2, flip: .79, back: .8, deal: .79 };
export const INTRO = .3, RISE = .24, FALL = .24, OUTRO = .3;
export const FRONT_C = .32; // where "show this project" lands: its front, the proof played

export const clamp = v => Math.max(0, Math.min(1, v));
export const smooth = t => t * t * t * (t * (t * 6 - 15) + 10); // starts and stops with no jolt (zero speed and acceleration)
export const proofOf = c => clamp((c - .1) / .2);               // how far the front's proof has played
export const changeStart = j => j - (j ? 1 - PH.deal : RISE);    // the hand-over into card j (j = N: back to the table)
export const changeEnd = (j, N) => j + (j < N ? PH.in : FALL);

export function stepOf(sys, c) {
  const n = sys.steps.length;
  return n && c >= PH.back && c < PH.deal ? Math.min(n - 1, Math.floor((c - PH.back) / (PH.deal - PH.back) * n)) : -1;
}
export const stageC = (n, j) => PH.back + (j + .5) / n * (PH.deal - PH.back); // the middle of step j
