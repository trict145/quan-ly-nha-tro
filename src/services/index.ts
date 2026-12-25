import type { Auth, Repo } from './types'
import { localRepo } from './localRepo'
import { localAuth } from './localAuth'
import { supabaseServices } from './supabase'
import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL, key = import.meta.env.VITE_SUPABASE_ANON_KEY
export const isCloud: boolean = !!(url && key)
const client = url && key ? createClient(url, key) : null
const cloud = client ? supabaseServices(client) : null
export const accessToken = async () => (await client?.auth.getSession())?.data.session?.access_token ?? ''
export const repo: Repo = cloud?.repo ?? localRepo
export const auth: Auth = cloud?.auth ?? localAuth
