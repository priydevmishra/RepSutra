import * as v from 'valibot';
import { HHmm } from './common.ts';

export const ProfileUpdate = v.partial(
  v.strictObject({
    displayName: v.pipe(v.string(), v.maxLength(60)),
    sex: v.picklist(['male', 'female', 'unspecified']),
    birthYear: v.pipe(v.number(), v.integer(), v.minValue(1930), v.maxValue(2020)),
    heightCm: v.pipe(v.number(), v.minValue(100), v.maxValue(250)),
    weightKg: v.pipe(v.number(), v.minValue(25), v.maxValue(300)),
    activityLevel: v.picklist(['sedentary', 'light', 'moderate', 'very']),
    goal: v.picklist(['cut', 'maintain', 'bulk']),
    dietType: v.picklist(['veg', 'egg', 'nonveg']),
    timezone: v.pipe(v.string(), v.minLength(3), v.maxLength(64)),
    wakeTime: HHmm,
    sleepTime: HHmm,
    gymTime: v.nullable(HHmm),
    gymDurationMin: v.pipe(v.number(), v.integer(), v.minValue(15), v.maxValue(240)),
    sleepTargetHours: v.pipe(v.number(), v.minValue(4), v.maxValue(12)),
    kcalOverride: v.nullable(v.pipe(v.number(), v.integer(), v.minValue(1000), v.maxValue(6000))),
    onboarded: v.literal(true),
  }),
);
export type ProfileUpdate = v.InferOutput<typeof ProfileUpdate>;
