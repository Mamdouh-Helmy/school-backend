/* eslint-disable @typescript-eslint/no-explicit-any */
import mongoose, { Schema, SchemaOptions } from "mongoose";

// Loosely-typed schema factory: Mongoose's deep SchemaDefinition typing makes tsc extremely slow/heavy.
export function makeSchema(def: Record<string, any>, options?: SchemaOptions): Schema {
  return new Schema(def as any, options as any) as Schema;
}

// Reuses the compiled model during Next.js hot reloads. Typed as `any` on purpose (see above).
export function defineModel(name: string, schema: Schema): any {
  return mongoose.models[name] ?? mongoose.model(name, schema as any);
}
