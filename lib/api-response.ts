import { NextResponse } from "next/server";

/** CORS headers for public storefront endpoints called from the browser. */
export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

export const corsPreflight = () => NextResponse.json({}, { headers: corsHeaders });

export const jsonOk = (data: unknown, status = 200) =>
  NextResponse.json(data, { status, headers: corsHeaders });

/**
 * Errors are always JSON `{ message }` so the storefront can show them.
 * `stage` is an optional, non-sensitive label of which step failed, for debugging.
 */
export const jsonError = (message: string, status: number, stage?: string) =>
  NextResponse.json(stage ? { message, stage } : { message }, { status, headers: corsHeaders });
