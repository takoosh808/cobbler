
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "account_trades": {
                  Row: {
                    "account_id": string,"trade": Database["public"]['Enums']["trade"]
                  }
                  ComputedFields: never
                  Insert: {
                    "account_id"?: string,"trade": Database["public"]['Enums']["trade"]
                  }
                  Update: {
                    "account_id"?: string,"trade"?: Database["public"]['Enums']["trade"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "account_trades_account_id_fkey"
      columns: ["account_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"applications": {
                  Row: {
                    "created_at": string,"developer_id": string,"message": string,"ordinal": number,"problem_id": string,"terms_version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"developer_id"?: string,"message": string,"ordinal"?: never,"problem_id": string,"terms_version": number
                  }
                  Update: {
                    "created_at"?: string,"developer_id"?: string,"message"?: string,"ordinal"?: never,"problem_id"?: string,"terms_version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "applications_developer_id_fkey"
      columns: ["developer_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "applications_problem_id_fkey"
      columns: ["problem_id"]
isOneToOne: false
      referencedRelation: "problems"
      referencedColumns: ["id"]
    }
                  ]
                },"auth_requests": {
                  Row: {
                    "kind": string,"requested_at": string,"source": unknown
                  }
                  ComputedFields: never
                  Insert: {
                    "kind": string,"requested_at"?: string,"source": unknown
                  }
                  Update: {
                    "kind"?: string,"requested_at"?: string,"source"?: unknown
                  }
                  Relationships: [
                    
                  ]
                },"cancelled_jobs": {
                  Row: {
                    "business_id": string | null,"business_name": string,"cancelled_at": string,"developer_id": string | null,"id": string,"ordinal": number,"private": boolean,"problem_id": string | null,"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "business_id"?: string | null,"business_name": string,"cancelled_at": string,"developer_id"?: string | null,"id"?: string,"ordinal"?: never,"private"?: boolean,"problem_id"?: string | null,"title": string
                  }
                  Update: {
                    "business_id"?: string | null,"business_name"?: string,"cancelled_at"?: string,"developer_id"?: string | null,"id"?: string,"ordinal"?: never,"private"?: boolean,"problem_id"?: string | null,"title"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "cancelled_jobs_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "cancelled_jobs_developer_id_fkey"
      columns: ["developer_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "cancelled_jobs_problem_id_fkey"
      columns: ["problem_id"]
isOneToOne: false
      referencedRelation: "problems"
      referencedColumns: ["id"]
    }
                  ]
                },"completed_jobs": {
                  Row: {
                    "business_id": string | null,"business_name": string,"completed_at": string,"developer_id": string | null,"developer_name": string,"ordinal": number,"payment_confirmed": boolean,"private": boolean,"problem_id": string | null,"reward_usd": number | null,"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "business_id"?: string | null,"business_name": string,"completed_at"?: string,"developer_id"?: string | null,"developer_name": string,"ordinal"?: never,"payment_confirmed": boolean,"private"?: boolean,"problem_id"?: string | null,"reward_usd"?: number | null,"title": string
                  }
                  Update: {
                    "business_id"?: string | null,"business_name"?: string,"completed_at"?: string,"developer_id"?: string | null,"developer_name"?: string,"ordinal"?: never,"payment_confirmed"?: boolean,"private"?: boolean,"problem_id"?: string | null,"reward_usd"?: number | null,"title"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "completed_jobs_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "completed_jobs_developer_id_fkey"
      columns: ["developer_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "completed_jobs_problem_id_fkey"
      columns: ["problem_id"]
isOneToOne: true
      referencedRelation: "problems"
      referencedColumns: ["id"]
    }
                  ]
                },"image_removals": {
                  Row: {
                    "path": string,"queued_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "path": string,"queued_at"?: string
                  }
                  Update: {
                    "path"?: string,"queued_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"image_uploads": {
                  Row: {
                    "account_id": string,"created_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "account_id": string,"created_at"?: string
                  }
                  Update: {
                    "account_id"?: string,"created_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "image_uploads_account_id_fkey"
      columns: ["account_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"jobs": {
                  Row: {
                    "business_confirmed_at": string | null,"business_id": string,"cancelled_at": string | null,"completed_at": string | null,"deadline_at": string | null,"developer_confirmed_at": string | null,"developer_id": string,"feedback": string | null,"id": string,"ordinal": number,"picked_at": string,"problem_id": string,"revision": number,"state": Database["public"]['Enums']["job_state"],"submission_link": string | null,"submission_notes": string | null,"title": string,"is_overdue": boolean | null
                  }
                  ComputedFields: "is_overdue"
                  Insert: {
                    "business_confirmed_at"?: string | null,"business_id": string,"cancelled_at"?: string | null,"completed_at"?: string | null,"deadline_at"?: string | null,"developer_confirmed_at"?: string | null,"developer_id": string,"feedback"?: string | null,"id"?: string,"ordinal"?: never,"picked_at"?: string,"problem_id": string,"revision"?: number,"state"?: Database["public"]['Enums']["job_state"],"submission_link"?: string | null,"submission_notes"?: string | null,"title": string
                  }
                  Update: {
                    "business_confirmed_at"?: string | null,"business_id"?: string,"cancelled_at"?: string | null,"completed_at"?: string | null,"deadline_at"?: string | null,"developer_confirmed_at"?: string | null,"developer_id"?: string,"feedback"?: string | null,"id"?: string,"ordinal"?: never,"picked_at"?: string,"problem_id"?: string,"revision"?: number,"state"?: Database["public"]['Enums']["job_state"],"submission_link"?: string | null,"submission_notes"?: string | null,"title"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "jobs_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "jobs_developer_id_fkey"
      columns: ["developer_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "jobs_picked_applicant_fkey"
      columns: ["problem_id","developer_id"]
isOneToOne: false
      referencedRelation: "applications"
      referencedColumns: ["problem_id","developer_id"]
    },{
      foreignKeyName: "jobs_problem_id_fkey"
      columns: ["problem_id"]
isOneToOne: false
      referencedRelation: "problems"
      referencedColumns: ["id"]
    }
                  ]
                },"page_images": {
                  Row: {
                    "content_type": string,"created_at": string,"description": string | null,"height": number,"id": string,"kind": Database["public"]['Enums']["image_kind"],"page_id": string,"path": string,"slot": number,"width": number
                  }
                  ComputedFields: never
                  Insert: {
                    "content_type": string,"created_at"?: string,"description"?: string | null,"height": number,"id"?: string,"kind": Database["public"]['Enums']["image_kind"],"page_id": string,"path"?: never,"slot": number,"width": number
                  }
                  Update: {
                    "content_type"?: string,"created_at"?: string,"description"?: string | null,"height"?: number,"id"?: string,"kind"?: Database["public"]['Enums']["image_kind"],"page_id"?: string,"path"?: never,"slot"?: number,"width"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "page_images_page_id_fkey"
      columns: ["page_id"]
isOneToOne: false
      referencedRelation: "public_pages"
      referencedColumns: ["id"]
    }
                  ]
                },"problems": {
                  Row: {
                    "business_id": string,"category": Database["public"]['Enums']["problem_category"],"category_filter": string,"closed_at": string | null,"created_at": string,"description": string,"done_when": string,"expected_result": string | null,"id": string,"is_direct": boolean | null,"link_url": string | null,"ordinal": number,"priority": Database["public"]['Enums']["ticket_priority"] | null,"refused_at": string | null,"reward_usd": number | null,"sent_to": string | null,"steps_to_reproduce": string | null,"summary": string | null,"taken": boolean,"technology": string | null,"terms_version": number,"ticket_number": number,"title": string,"type": Database["public"]['Enums']["ticket_type"] | null,"type_filter": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "business_id"?: string,"category": Database["public"]['Enums']["problem_category"],"category_filter"?: never,"closed_at"?: string | null,"created_at"?: string,"description": string,"done_when": string,"expected_result"?: string | null,"id"?: string,"is_direct"?: never,"link_url"?: string | null,"ordinal"?: never,"priority"?: Database["public"]['Enums']["ticket_priority"] | null,"refused_at"?: string | null,"reward_usd"?: number | null,"sent_to"?: string | null,"steps_to_reproduce"?: string | null,"summary"?: never,"taken"?: boolean,"technology"?: string | null,"terms_version"?: number,"ticket_number"?: number,"title": string,"type"?: Database["public"]['Enums']["ticket_type"] | null,"type_filter"?: never,"updated_at"?: string
                  }
                  Update: {
                    "business_id"?: string,"category"?: Database["public"]['Enums']["problem_category"],"category_filter"?: never,"closed_at"?: string | null,"created_at"?: string,"description"?: string,"done_when"?: string,"expected_result"?: string | null,"id"?: string,"is_direct"?: never,"link_url"?: string | null,"ordinal"?: never,"priority"?: Database["public"]['Enums']["ticket_priority"] | null,"refused_at"?: string | null,"reward_usd"?: number | null,"sent_to"?: string | null,"steps_to_reproduce"?: string | null,"summary"?: never,"taken"?: boolean,"technology"?: string | null,"terms_version"?: number,"ticket_number"?: number,"title"?: string,"type"?: Database["public"]['Enums']["ticket_type"] | null,"type_filter"?: never,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "problems_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "problems_sent_to_fkey"
      columns: ["sent_to"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"professors": {
                  Row: {
                    "account_id": string,"approved_at": string | null,"details": string,"requested_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "account_id"?: string,"approved_at"?: string | null,"details": string,"requested_at"?: string
                  }
                  Update: {
                    "account_id"?: string,"approved_at"?: string | null,"details"?: string,"requested_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "professors_account_id_fkey"
      columns: ["account_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "adult_confirmed_at": string,"bio": string,"created_at": string,"display_name": string,"id": string,"role": Database["public"]['Enums']["account_role"],"updated_at": string,"website_url": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "adult_confirmed_at"?: string,"bio"?: string,"created_at"?: string,"display_name": string,"id": string,"role": Database["public"]['Enums']["account_role"],"updated_at"?: string,"website_url"?: string | null
                  }
                  Update: {
                    "adult_confirmed_at"?: string,"bio"?: string,"created_at"?: string,"display_name"?: string,"id"?: string,"role"?: Database["public"]['Enums']["account_role"],"updated_at"?: string,"website_url"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"public_pages": {
                  Row: {
                    "about": string | null,"account_id": string,"address": string | null,"created_at": string,"goods": string | null,"id": string,"is_public": boolean,"kind": Database["public"]['Enums']["account_role"],"opening_hours": string | null,"start_price_usd": number | null,"story": string | null,"trade": Database["public"]['Enums']["trade"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "about"?: string | null,"account_id"?: string,"address"?: string | null,"created_at"?: string,"goods"?: string | null,"id"?: string,"is_public"?: boolean,"kind"?: Database["public"]['Enums']["account_role"],"opening_hours"?: string | null,"start_price_usd"?: number | null,"story"?: string | null,"trade": Database["public"]['Enums']["trade"],"updated_at"?: string
                  }
                  Update: {
                    "about"?: string | null,"account_id"?: string,"address"?: string | null,"created_at"?: string,"goods"?: string | null,"id"?: string,"is_public"?: boolean,"kind"?: Database["public"]['Enums']["account_role"],"opening_hours"?: string | null,"start_price_usd"?: number | null,"story"?: string | null,"trade"?: Database["public"]['Enums']["trade"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "public_pages_account_id_fkey"
      columns: ["account_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"reports": {
                  Row: {
                    "account_id": string | null,"created_at": string,"details": string,"id": string,"image_id": string | null,"problem_id": string | null,"reason": Database["public"]['Enums']["report_reason"],"reporter_id": string | null,"reporter_name": string | null,"resolved_at": string | null,"target_kind": string | null,"target_name": string | null,"target_text": string | null,"target_title": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "account_id"?: string | null,"created_at"?: string,"details": string,"id"?: string,"image_id"?: string | null,"problem_id"?: string | null,"reason": Database["public"]['Enums']["report_reason"],"reporter_id"?: string | null,"reporter_name"?: string | null,"resolved_at"?: string | null,"target_kind"?: string | null,"target_name"?: string | null,"target_text"?: string | null,"target_title"?: string | null
                  }
                  Update: {
                    "account_id"?: string | null,"created_at"?: string,"details"?: string,"id"?: string,"image_id"?: string | null,"problem_id"?: string | null,"reason"?: Database["public"]['Enums']["report_reason"],"reporter_id"?: string | null,"reporter_name"?: string | null,"resolved_at"?: string | null,"target_kind"?: string | null,"target_name"?: string | null,"target_text"?: string | null,"target_title"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "reports_account_id_fkey"
      columns: ["account_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_image_id_fkey"
      columns: ["image_id"]
isOneToOne: false
      referencedRelation: "page_images"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_problem_id_fkey"
      columns: ["problem_id"]
isOneToOne: false
      referencedRelation: "problems"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_reporter_id_fkey"
      columns: ["reporter_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "accept_direct_job":
{ Args: { "target_problem": string }; Returns: {
              "business_confirmed_at": string | null,
"business_id": string,
"cancelled_at": string | null,
"completed_at": string | null,
"deadline_at": string | null,
"developer_confirmed_at": string | null,
"developer_id": string,
"feedback": string | null,
"id": string,
"ordinal": number,
"picked_at": string,
"problem_id": string,
"revision": number,
"state": Database["public"]['Enums']["job_state"],
"submission_link": string | null,
"submission_notes": string | null,
"title": string
            }
                          SetofOptions: {
        from: "*"
        to: "jobs"
        isOneToOne: true
        isSetofReturn: false
      } },
"accept_work":
{ Args: { "seen_revision": number,"target_job": string }; Returns: {
              "business_confirmed_at": string | null,
"business_id": string,
"cancelled_at": string | null,
"completed_at": string | null,
"deadline_at": string | null,
"developer_confirmed_at": string | null,
"developer_id": string,
"feedback": string | null,
"id": string,
"ordinal": number,
"picked_at": string,
"problem_id": string,
"revision": number,
"state": Database["public"]['Enums']["job_state"],
"submission_link": string | null,
"submission_notes": string | null,
"title": string
            }
                          SetofOptions: {
        from: "*"
        to: "jobs"
        isOneToOne: true
        isSetofReturn: false
      } },
"admit_auth_request":
{ Args: { "action": string,"visitor": unknown }; Returns: boolean
                           },
"cancel_job":
{ Args: { "target_job": string }; Returns: {
              "business_confirmed_at": string | null,
"business_id": string,
"cancelled_at": string | null,
"completed_at": string | null,
"deadline_at": string | null,
"developer_confirmed_at": string | null,
"developer_id": string,
"feedback": string | null,
"id": string,
"ordinal": number,
"picked_at": string,
"problem_id": string,
"revision": number,
"state": Database["public"]['Enums']["job_state"],
"submission_link": string | null,
"submission_notes": string | null,
"title": string
            }
                          SetofOptions: {
        from: "*"
        to: "jobs"
        isOneToOne: true
        isSetofReturn: false
      } },
"complete_account":
{ Args: { "confirmed_adult": boolean,"new_display_name": string,"new_password": string,"new_role": Database["public"]['Enums']["account_role"] }; Returns: undefined
                           },
"confirm_payment":
{ Args: { "target_job": string }; Returns: {
              "business_confirmed_at": string | null,
"business_id": string,
"cancelled_at": string | null,
"completed_at": string | null,
"deadline_at": string | null,
"developer_confirmed_at": string | null,
"developer_id": string,
"feedback": string | null,
"id": string,
"ordinal": number,
"picked_at": string,
"problem_id": string,
"revision": number,
"state": Database["public"]['Enums']["job_state"],
"submission_link": string | null,
"submission_notes": string | null,
"title": string
            }
                          SetofOptions: {
        from: "*"
        to: "jobs"
        isOneToOne: true
        isSetofReturn: false
      } },
"has_account":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_approved_professor":
{ Args: { "account": string }; Returns: boolean
                           },
"is_overdue":
{ Args: { "job": Omit<Database["public"]['Tables']["jobs"]['Row'], Database["public"]['Tables']["jobs"]['ComputedFields']> }; Returns: boolean
                           },
"is_unpaid":
{ Args: { "problem": string }; Returns: boolean
                           },
"list_directory":
{ Args: { "after_page"?: string,"trade_filter"?: Database["public"]['Enums']["trade"] }; Returns: {
              "display_name": string,"id": string,"image_description": string,"image_height": number,"image_id": string,"image_kind": Database["public"]['Enums']["image_kind"],"image_width": number,"professor": boolean,"summary": string,"trade": Database["public"]['Enums']["trade"]
            }[]
                           },
"list_page_images":
{ Args: { "page": string }; Returns: {
              "description": string,"height": number,"id": string,"kind": Database["public"]['Enums']["image_kind"],"width": number
            }[]
                           },
"list_public_jobs":
{ Args: { "after_job"?: string,"page": string }; Returns: {
              "category": Database["public"]['Enums']["problem_category"],"id": string,"priority": Database["public"]['Enums']["ticket_priority"],"reward_usd": number,"summary": string,"ticket_number": number,"title": string,"type": Database["public"]['Enums']["ticket_type"]
            }[]
                           },
"lock_rate_limit":
{ Args: { "account": string,"action": string }; Returns: undefined
                           },
"new_ticket_number":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"pick_developer":
{ Args: { "target_developer": string,"target_problem": string }; Returns: {
              "business_confirmed_at": string | null,
"business_id": string,
"cancelled_at": string | null,
"completed_at": string | null,
"deadline_at": string | null,
"developer_confirmed_at": string | null,
"developer_id": string,
"feedback": string | null,
"id": string,
"ordinal": number,
"picked_at": string,
"problem_id": string,
"revision": number,
"state": Database["public"]['Enums']["job_state"],
"submission_link": string | null,
"submission_notes": string | null,
"title": string
            }
                          SetofOptions: {
        from: "*"
        to: "jobs"
        isOneToOne: true
        isSetofReturn: false
      } },
"purge_removed_images":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"read_page_image":
{ Args: { "image": string }; Returns: {
              "content_type": string,"path": string
            }[]
                           },
"read_public_job":
{ Args: { "job": string }; Returns: {
              "category": Database["public"]['Enums']["problem_category"],"description": string,"display_name": string,"done_when": string,"expected_result": string,"id": string,"link_url": string,"page_id": string,"priority": Database["public"]['Enums']["ticket_priority"],"reward_usd": number,"steps_to_reproduce": string,"technology": string,"ticket_number": number,"title": string,"type": Database["public"]['Enums']["ticket_type"]
            }[]
                           },
"read_public_page":
{ Args: { "page": string }; Returns: {
              "about": string,"address": string,"display_name": string,"goods": string,"id": string,"kind": Database["public"]['Enums']["account_role"],"opening_hours": string,"start_price_usd": number,"story": string,"trade": Database["public"]['Enums']["trade"]
            }[]
                           },
"refuse_direct_job":
{ Args: { "target_problem": string }; Returns: undefined
                           },
"refuse_job_change":
{ Args: { "actor"?: Database["public"]['Enums']["account_role"],"target_job": string }; Returns: undefined
                           },
"request_changes":
{ Args: { "note": string,"seen_revision": number,"target_job": string }; Returns: {
              "business_confirmed_at": string | null,
"business_id": string,
"cancelled_at": string | null,
"completed_at": string | null,
"deadline_at": string | null,
"developer_confirmed_at": string | null,
"developer_id": string,
"feedback": string | null,
"id": string,
"ordinal": number,
"picked_at": string,
"problem_id": string,
"revision": number,
"state": Database["public"]['Enums']["job_state"],
"submission_link": string | null,
"submission_notes": string | null,
"title": string
            }
                          SetofOptions: {
        from: "*"
        to: "jobs"
        isOneToOne: true
        isSetofReturn: false
      } },
"require_account":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"reserve_page_image":
{ Args: { "caption"?: string,"image_type": Database["public"]['Enums']["image_kind"],"mime": string,"pixels_high": number,"pixels_wide": number,"target_page": string }; Returns: {
              "id": string,"path": string
            }[]
                           },
"response_window":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"settle_jobs":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"submit_work":
{ Args: { "link": string,"notes": string,"seen_revision": number,"target_job": string }; Returns: {
              "business_confirmed_at": string | null,
"business_id": string,
"cancelled_at": string | null,
"completed_at": string | null,
"deadline_at": string | null,
"developer_confirmed_at": string | null,
"developer_id": string,
"feedback": string | null,
"id": string,
"ordinal": number,
"picked_at": string,
"problem_id": string,
"revision": number,
"state": Database["public"]['Enums']["job_state"],
"submission_link": string | null,
"submission_notes": string | null,
"title": string
            }
                          SetofOptions: {
        from: "*"
        to: "jobs"
        isOneToOne: true
        isSetofReturn: false
      } },
"takes_applications":
{ Args: { "problem": string }; Returns: boolean
                           }
          }
          Enums: {
            "account_role": "business"|"developer","image_kind": "logo"|"photo","job_state": "picked"|"submitted"|"changes-requested"|"accepted"|"completed"|"cancelled","problem_category": "website"|"automation"|"data"|"mobile"|"integration"|"other","report_reason": "spam"|"scam"|"payment"|"offensive"|"other","ticket_priority": "low"|"normal"|"high","ticket_type": "bug"|"new-feature"|"change"|"task","trade": "food"|"shop"|"beauty"|"repair"|"home-services"|"health"|"education"|"events"|"websites"|"automation"|"data"|"mobile-apps"|"integrations"|"design"|"other"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            "account_role": ["business", "developer"],"image_kind": ["logo", "photo"],"job_state": ["picked", "submitted", "changes-requested", "accepted", "completed", "cancelled"],"problem_category": ["website", "automation", "data", "mobile", "integration", "other"],"report_reason": ["spam", "scam", "payment", "offensive", "other"],"ticket_priority": ["low", "normal", "high"],"ticket_type": ["bug", "new-feature", "change", "task"],"trade": ["food", "shop", "beauty", "repair", "home-services", "health", "education", "events", "websites", "automation", "data", "mobile-apps", "integrations", "design", "other"]
          }
        }
} as const
