// Key poses for each exercise loop: bone rotations in degrees on top of the
// model's rest pose (a T-pose facing +Z). `plant` pins a bone (the standing
// foot) to a world spot so the body moves around it. `frame` = [centre z,
// centre y, half height] of the side view, in metres. `weights` hangs a
// kettlebell from each hand.
//
// Axes found on this skeleton: thigh/calf/foot X+ = leg back / knee bend /
// toes down; spine and pelvis X+ = bend forward; upperarm_l Z- and
// upperarm_r Z+ lower the arms from the T-pose, then upperarm_l Y- and
// upperarm_r Y+ swing them forward.

const BOX_H = 0.22;
const ANKLE = 0.086; // foot bone height above the sole

/** Arms hanging, swung `fwd` degrees forward, `out` degrees down from the T-pose. */
const arms = (fwd = 0, out = 78, bend = 8) => ({
  upperarm_l: [0, -fwd, -out],
  upperarm_r: [0, fwd, out],
  lowerarm_l: [0, 0, bend],
  lowerarm_r: [0, 0, -bend],
});

/** Hold a pose for a share of the loop: [at, pose] pairs to key list. */
const keys = (...pairs) => pairs.map(([at, pose]) => ({ at, pose }));

const STEP = { kind: "box", size: [0.5, BOX_H, 0.34], at: [0, BOX_H / 2, -0.06] };
const onBox = [0.114, BOX_H + ANKLE, -0.04];
const onFloor = [0.114, ANKLE, 0];

// ---- Slow step-down: stand on the box, lower 3 s to a heel touch in front.
const sdTop = { ...arms(), thigh_r: [-12, 0, 0], calf_r: [18, 0, 0], foot_r: [8, 0, 0] };
const sdBottom = {
  ...arms(10, 70),
  spine_01: [20, 0, 0],
  spine_02: [8, 0, 0],
  thigh_l: [-63, 0, 0],
  calf_l: [94, 0, 0],
  foot_l: [-31, 0, 0],
  thigh_r: [-36, 0, 0],
  calf_r: [6, 0, 0],
  foot_r: [-20, 0, 0],
};

// ---- Step-up: front foot on the box, drive up to standing, knee lifts.
const suBottom = {
  ...arms(12),
  spine_01: [16, 0, 0],
  thigh_l: [-58, 0, 0],
  calf_l: [72, 0, 0],
  foot_l: [-14, 0, 0],
  thigh_r: [14, 0, 0],
  calf_r: [10, 0, 0],
  foot_r: [-6, 0, 0],
};
const suTop = { ...arms(0), thigh_r: [-68, 0, 0], calf_r: [82, 0, 0], foot_r: [12, 0, 0] };

// ---- Romanian deadlift: soft knees, hips back, bells close to the legs.
const rdlTop = { ...arms(0, 82, 0), calf_l: [4, 0, 0], calf_r: [4, 0, 0], foot_l: [-4, 0, 0], foot_r: [-4, 0, 0] };
const rdlBottom = {
  ...arms(68, 84, 0),
  pelvis: [62, 0, 0],
  spine_01: [6, 0, 0],
  neck_01: [-14, 0, 0],
  thigh_l: [-74, 0, 0],
  thigh_r: [-74, 0, 0],
  calf_l: [20, 0, 0],
  calf_r: [20, 0, 0],
  foot_l: [-8, 0, 0],
  foot_r: [-8, 0, 0],
};

// ---- Single-leg calf raise on the box's back edge, heel off the edge.
const CALF_BOX = { kind: "box", size: [0.5, BOX_H, 0.34], at: [0, BOX_H / 2, 0.27] };
const calfFree = { thigh_r: [-4, 0, 0], calf_r: [72, 0, 0], foot_r: [20, 0, 0] };
const calfLow = { ...arms(), ...calfFree, foot_l: [-26, 0, 0] };
const calfHigh = { ...arms(), ...calfFree, foot_l: [48, 0, 0] };

// ---- Balance on one leg: still, with a small sway at the ankle and arms.
const balA = { ...arms(4, 62), thigh_r: [-56, 0, 0], calf_r: [74, 0, 0], foot_r: [16, 0, 0], foot_l: [2, 0, 0] };
const balB = { ...arms(8, 60), thigh_r: [-60, 0, 0], calf_r: [76, 0, 0], foot_r: [16, 0, 0], foot_l: [-3, 0, 0], spine_01: [3, 0, 0] };

// ---- Warm-up leg swings: free leg swings forward and back.
const swingFront = { ...arms(14), thigh_r: [-48, 0, 0], calf_r: [12, 0, 0], foot_r: [-6, 0, 0], spine_01: [-3, 0, 0] };
const swingBack = { ...arms(-8), thigh_r: [32, 0, 0], calf_r: [24, 0, 0], foot_r: [16, 0, 0], spine_01: [6, 0, 0] };

export const LOOPS = {
  warmup: {
    seconds: 2.4,
    keys: keys([0, swingBack], [0.5, swingFront], [1, swingBack]),
    plant: { bone: "foot_l", at: onFloor },
    frame: [0.05, 0.95, 1.0],
  },
  stepup: {
    seconds: 3.5,
    keys: keys([0, suBottom], [0.1, suBottom], [0.42, suTop], [0.58, suTop], [0.9, suBottom], [1, suBottom]),
    plant: { bone: "foot_l", at: onBox },
    props: [STEP],
    frame: [0.0, 1.06, 1.08],
  },
  stepdown: {
    seconds: 5,
    keys: keys([0, sdTop], [0.08, sdTop], [0.68, sdBottom], [0.74, sdBottom], [0.94, sdTop], [1, sdTop]),
    plant: { bone: "foot_l", at: onBox },
    props: [STEP],
    frame: [0.1, 1.06, 1.08],
  },
  rdl: {
    seconds: 4,
    keys: keys([0, rdlTop], [0.1, rdlTop], [0.5, rdlBottom], [0.58, rdlBottom], [0.9, rdlTop], [1, rdlTop]),
    plant: { bone: "foot_l", at: onFloor },
    weights: true,
    frame: [0.2, 0.95, 1.0],
  },
  calf: {
    seconds: 3,
    keys: keys([0, calfLow], [0.1, calfLow], [0.42, calfHigh], [0.58, calfHigh], [0.92, calfLow], [1, calfLow]),
    plant: { bone: "ball_l", at: [0.114, BOX_H + 0.015, 0.13] },
    props: [CALF_BOX],
    frame: [0.1, 1.12, 1.14],
  },
  balance: {
    seconds: 4,
    keys: keys([0, balA], [0.5, balB], [1, balA]),
    plant: { bone: "foot_l", at: onFloor },
    frame: [0.05, 0.95, 1.0],
  },
};
