import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

const SUPABASE_URL = "https://wgucjikrstoayngqrydm.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_J5PdQUpqnvSdXfFHNeNjXg_s45EL6h9";

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
