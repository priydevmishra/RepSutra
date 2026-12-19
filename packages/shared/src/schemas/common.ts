import * as v from 'valibot';

export const Uuid = v.pipe(v.string(), v.uuid());
export const IsoDateTime = v.pipe(v.string(), v.isoTimestamp());
export const IsoDate = v.pipe(v.string(), v.isoDate());
export const HHmm = v.pipe(v.string(), v.regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:mm'));
export const Slug = v.pipe(v.string(), v.minLength(1), v.maxLength(80));
export const ErrorBody = v.object({ error: v.object({ code: v.string(), message: v.string() }) });
