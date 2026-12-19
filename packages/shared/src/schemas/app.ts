import * as v from 'valibot';

export const AppVersion = v.object({
  versionCode: v.number(),
  versionName: v.string(),
  apkUrl: v.string(),
  notes: v.string(),
});
export type AppVersion = v.InferOutput<typeof AppVersion>;
