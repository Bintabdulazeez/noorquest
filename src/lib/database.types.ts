
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "age_groups": {
                  Row: {
                    "created_at": string,"id": number,"is_active": boolean,"level_label": string,"max_age": number | null,"min_age": number,"name": string,"slug": string,"sort_order": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: number,"is_active"?: boolean,"level_label": string,"max_age"?: number | null,"min_age": number,"name": string,"slug": string,"sort_order"?: number,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: number,"is_active"?: boolean,"level_label"?: string,"max_age"?: number | null,"min_age"?: number,"name"?: string,"slug"?: string,"sort_order"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"answer_options": {
                  Row: {
                    "id": string,"is_arabic": boolean,"is_correct": boolean,"match_text": string | null,"position": number,"question_id": string,"text": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"is_arabic"?: boolean,"is_correct"?: boolean,"match_text"?: string | null,"position"?: number,"question_id": string,"text": string
                  }
                  Update: {
                    "id"?: string,"is_arabic"?: boolean,"is_correct"?: boolean,"match_text"?: string | null,"position"?: number,"question_id"?: string,"text"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "answer_options_question_id_fkey"
      columns: ["question_id"]
isOneToOne: false
      referencedRelation: "questions"
      referencedColumns: ["id"]
    }
                  ]
                },"attempt_questions": {
                  Row: {
                    "attempt_id": string,"match_choices": (string)[],"option_order": (string)[],"position": number,"question_id": string,"snapshot": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "attempt_id": string,"match_choices"?: (string)[],"option_order"?: (string)[],"position": number,"question_id": string,"snapshot": NonNullable<Json>
                  }
                  Update: {
                    "attempt_id"?: string,"match_choices"?: (string)[],"option_order"?: (string)[],"position"?: number,"question_id"?: string,"snapshot"?: NonNullable<Json>
                  }
                  Relationships: [
                    {
      foreignKeyName: "attempt_questions_attempt_id_fkey"
      columns: ["attempt_id"]
isOneToOne: false
      referencedRelation: "quiz_attempts"
      referencedColumns: ["id"]
    }
                  ]
                },"audit_logs": {
                  Row: {
                    "action": string,"actor_id": string | null,"created_at": string,"details": NonNullable<Json>,"entity": string,"entity_id": string | null,"id": number
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"created_at"?: string,"details"?: NonNullable<Json>,"entity": string,"entity_id"?: string | null,"id"?: never
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"created_at"?: string,"details"?: NonNullable<Json>,"entity"?: string,"entity_id"?: string | null,"id"?: never
                  }
                  Relationships: [
                    {
      foreignKeyName: "audit_logs_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"badges": {
                  Row: {
                    "created_at": string,"criteria": NonNullable<Json>,"description": string,"icon": string,"id": string,"is_active": boolean,"name": string,"points_reward": number,"slug": string,"sort_order": number,"tier": Database["public"]['Enums']["badge_tier"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"criteria": NonNullable<Json>,"description"?: string,"icon"?: string,"id"?: string,"is_active"?: boolean,"name": string,"points_reward"?: number,"slug": string,"sort_order"?: number,"tier"?: Database["public"]['Enums']["badge_tier"],"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"criteria"?: NonNullable<Json>,"description"?: string,"icon"?: string,"id"?: string,"is_active"?: boolean,"name"?: string,"points_reward"?: number,"slug"?: string,"sort_order"?: number,"tier"?: Database["public"]['Enums']["badge_tier"],"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"categories": {
                  Row: {
                    "accent": string,"created_at": string,"description": string,"icon": string,"id": string,"image_path": string | null,"is_archived": boolean,"name": string,"slug": string,"sort_order": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accent"?: string,"created_at"?: string,"description"?: string,"icon"?: string,"id"?: string,"image_path"?: string | null,"is_archived"?: boolean,"name": string,"slug": string,"sort_order"?: number,"updated_at"?: string
                  }
                  Update: {
                    "accent"?: string,"created_at"?: string,"description"?: string,"icon"?: string,"id"?: string,"image_path"?: string | null,"is_archived"?: boolean,"name"?: string,"slug"?: string,"sort_order"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"challenge_attempts": {
                  Row: {
                    "attempt_id": string,"challenge_id": string,"completed_at": string,"id": string,"points_awarded": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attempt_id": string,"challenge_id": string,"completed_at"?: string,"id"?: string,"points_awarded"?: number,"user_id": string
                  }
                  Update: {
                    "attempt_id"?: string,"challenge_id"?: string,"completed_at"?: string,"id"?: string,"points_awarded"?: number,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "challenge_attempts_attempt_id_fkey"
      columns: ["attempt_id"]
isOneToOne: true
      referencedRelation: "quiz_attempts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "challenge_attempts_challenge_id_fkey"
      columns: ["challenge_id"]
isOneToOne: false
      referencedRelation: "daily_challenges"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "challenge_attempts_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"daily_challenges": {
                  Row: {
                    "age_group_id": number | null,"bonus_points": number,"challenge_date": string,"created_at": string,"created_by": string | null,"id": string,"quiz_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "age_group_id"?: number | null,"bonus_points"?: number,"challenge_date": string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"quiz_id": string
                  }
                  Update: {
                    "age_group_id"?: number | null,"bonus_points"?: number,"challenge_date"?: string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"quiz_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "daily_challenges_age_group_id_fkey"
      columns: ["age_group_id"]
isOneToOne: false
      referencedRelation: "age_groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "daily_challenges_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "daily_challenges_quiz_id_fkey"
      columns: ["quiz_id"]
isOneToOne: false
      referencedRelation: "quizzes"
      referencedColumns: ["id"]
    }
                  ]
                },"leaderboard_entries": {
                  Row: {
                    "period": string,"period_start": string,"points": number,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "period": string,"period_start": string,"points"?: number,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "period"?: string,"period_start"?: string,"points"?: number,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "leaderboard_entries_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"learning_streaks": {
                  Row: {
                    "current_streak": number,"last_activity_date": string | null,"longest_streak": number,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "current_streak"?: number,"last_activity_date"?: string | null,"longest_streak"?: number,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "current_streak"?: number,"last_activity_date"?: string | null,"longest_streak"?: number,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "learning_streaks_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"link_attempts": {
                  Row: {
                    "attempted_at": string,"id": number,"parent_id": string,"success": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "attempted_at"?: string,"id"?: never,"parent_id": string,"success": boolean
                  }
                  Update: {
                    "attempted_at"?: string,"id"?: never,"parent_id"?: string,"success"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "link_attempts_parent_id_fkey"
      columns: ["parent_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"link_codes": {
                  Row: {
                    "child_id": string,"code": string,"created_at": string,"expires_at": string,"used_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "child_id": string,"code": string,"created_at"?: string,"expires_at": string,"used_at"?: string | null
                  }
                  Update: {
                    "child_id"?: string,"code"?: string,"created_at"?: string,"expires_at"?: string,"used_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "link_codes_child_id_fkey"
      columns: ["child_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "body": string,"created_at": string,"dedupe_key": string | null,"id": string,"link": string | null,"read_at": string | null,"title": string,"type": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string,"created_at"?: string,"dedupe_key"?: string | null,"id"?: string,"link"?: string | null,"read_at"?: string | null,"title": string,"type": string,"user_id": string
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"dedupe_key"?: string | null,"id"?: string,"link"?: string | null,"read_at"?: string | null,"title"?: string,"type"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"parent_child_links": {
                  Row: {
                    "child_id": string,"created_at": string,"id": string,"parent_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "child_id": string,"created_at"?: string,"id"?: string,"parent_id": string
                  }
                  Update: {
                    "child_id"?: string,"created_at"?: string,"id"?: string,"parent_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "parent_child_links_child_id_fkey"
      columns: ["child_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "parent_child_links_parent_id_fkey"
      columns: ["parent_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"platform_settings": {
                  Row: {
                    "description": string | null,"is_public": boolean,"key": string,"updated_at": string,"updated_by": string | null,"value": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "description"?: string | null,"is_public"?: boolean,"key": string,"updated_at"?: string,"updated_by"?: string | null,"value": NonNullable<Json>
                  }
                  Update: {
                    "description"?: string | null,"is_public"?: boolean,"key"?: string,"updated_at"?: string,"updated_by"?: string | null,"value"?: NonNullable<Json>
                  }
                  Relationships: [
                    {
      foreignKeyName: "platform_settings_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"points_transactions": {
                  Row: {
                    "amount": number,"created_at": string,"description": string,"id": number,"reason": Database["public"]['Enums']["points_reason"],"ref_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"created_at"?: string,"description"?: string,"id"?: never,"reason": Database["public"]['Enums']["points_reason"],"ref_id": string,"user_id": string
                  }
                  Update: {
                    "amount"?: number,"created_at"?: string,"description"?: string,"id"?: never,"reason"?: Database["public"]['Enums']["points_reason"],"ref_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "points_transactions_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "account_type": Database["public"]['Enums']["account_type"],"age_group_id": number | null,"avatar": string,"consent_at": string | null,"created_at": string,"display_name": string,"id": string,"leaderboard_visible": boolean,"nickname": string,"notification_prefs": NonNullable<Json>,"parental_consent": Database["public"]['Enums']["consent_status"],"status": Database["public"]['Enums']["user_status"],"timezone": string,"total_points": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "account_type"?: Database["public"]['Enums']["account_type"],"age_group_id"?: number | null,"avatar"?: string,"consent_at"?: string | null,"created_at"?: string,"display_name": string,"id": string,"leaderboard_visible"?: boolean,"nickname": string,"notification_prefs"?: NonNullable<Json>,"parental_consent"?: Database["public"]['Enums']["consent_status"],"status"?: Database["public"]['Enums']["user_status"],"timezone"?: string,"total_points"?: number,"updated_at"?: string
                  }
                  Update: {
                    "account_type"?: Database["public"]['Enums']["account_type"],"age_group_id"?: number | null,"avatar"?: string,"consent_at"?: string | null,"created_at"?: string,"display_name"?: string,"id"?: string,"leaderboard_visible"?: boolean,"nickname"?: string,"notification_prefs"?: NonNullable<Json>,"parental_consent"?: Database["public"]['Enums']["consent_status"],"status"?: Database["public"]['Enums']["user_status"],"timezone"?: string,"total_points"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "profiles_age_group_id_fkey"
      columns: ["age_group_id"]
isOneToOne: false
      referencedRelation: "age_groups"
      referencedColumns: ["id"]
    }
                  ]
                },"questions": {
                  Row: {
                    "audio_path": string | null,"category_id": string,"created_at": string,"created_by": string | null,"difficulty": Database["public"]['Enums']["difficulty_level"],"explanation": string,"id": string,"image_path": string | null,"prompt": string,"prompt_arabic": string | null,"reference": string | null,"review_notes": string | null,"reviewed_at": string | null,"reviewed_by": string | null,"status": Database["public"]['Enums']["content_status"],"subcategory_id": string | null,"type": Database["public"]['Enums']["question_type"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "audio_path"?: string | null,"category_id": string,"created_at"?: string,"created_by"?: string | null,"difficulty"?: Database["public"]['Enums']["difficulty_level"],"explanation"?: string,"id"?: string,"image_path"?: string | null,"prompt": string,"prompt_arabic"?: string | null,"reference"?: string | null,"review_notes"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"status"?: Database["public"]['Enums']["content_status"],"subcategory_id"?: string | null,"type": Database["public"]['Enums']["question_type"],"updated_at"?: string
                  }
                  Update: {
                    "audio_path"?: string | null,"category_id"?: string,"created_at"?: string,"created_by"?: string | null,"difficulty"?: Database["public"]['Enums']["difficulty_level"],"explanation"?: string,"id"?: string,"image_path"?: string | null,"prompt"?: string,"prompt_arabic"?: string | null,"reference"?: string | null,"review_notes"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"status"?: Database["public"]['Enums']["content_status"],"subcategory_id"?: string | null,"type"?: Database["public"]['Enums']["question_type"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "questions_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "questions_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "questions_reviewed_by_fkey"
      columns: ["reviewed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "questions_subcategory_id_fkey"
      columns: ["subcategory_id"]
isOneToOne: false
      referencedRelation: "subcategories"
      referencedColumns: ["id"]
    }
                  ]
                },"quiz_age_groups": {
                  Row: {
                    "age_group_id": number,"quiz_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "age_group_id": number,"quiz_id": string
                  }
                  Update: {
                    "age_group_id"?: number,"quiz_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "quiz_age_groups_age_group_id_fkey"
      columns: ["age_group_id"]
isOneToOne: false
      referencedRelation: "age_groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quiz_age_groups_quiz_id_fkey"
      columns: ["quiz_id"]
isOneToOne: false
      referencedRelation: "quizzes"
      referencedColumns: ["id"]
    }
                  ]
                },"quiz_attempts": {
                  Row: {
                    "attempt_number": number,"created_at": string,"daily_challenge_id": string | null,"expires_at": string | null,"id": string,"quiz_id": string,"quiz_snapshot": NonNullable<Json>,"started_at": string,"status": Database["public"]['Enums']["attempt_status"],"submitted_at": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attempt_number"?: number,"created_at"?: string,"daily_challenge_id"?: string | null,"expires_at"?: string | null,"id"?: string,"quiz_id": string,"quiz_snapshot": NonNullable<Json>,"started_at"?: string,"status"?: Database["public"]['Enums']["attempt_status"],"submitted_at"?: string | null,"user_id": string
                  }
                  Update: {
                    "attempt_number"?: number,"created_at"?: string,"daily_challenge_id"?: string | null,"expires_at"?: string | null,"id"?: string,"quiz_id"?: string,"quiz_snapshot"?: NonNullable<Json>,"started_at"?: string,"status"?: Database["public"]['Enums']["attempt_status"],"submitted_at"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "quiz_attempts_daily_challenge_id_fkey"
      columns: ["daily_challenge_id"]
isOneToOne: false
      referencedRelation: "daily_challenges"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quiz_attempts_quiz_id_fkey"
      columns: ["quiz_id"]
isOneToOne: false
      referencedRelation: "quizzes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quiz_attempts_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"quiz_questions": {
                  Row: {
                    "position": number,"question_id": string,"quiz_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "position"?: number,"question_id": string,"quiz_id": string
                  }
                  Update: {
                    "position"?: number,"question_id"?: string,"quiz_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "quiz_questions_question_id_fkey"
      columns: ["question_id"]
isOneToOne: false
      referencedRelation: "questions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quiz_questions_quiz_id_fkey"
      columns: ["quiz_id"]
isOneToOne: false
      referencedRelation: "quizzes"
      referencedColumns: ["id"]
    }
                  ]
                },"quiz_results": {
                  Row: {
                    "attempt_id": string,"category_id": string,"correct_count": number,"created_at": string,"incorrect_count": number,"passed": boolean,"percentage": number,"points_earned": number,"quiz_id": string,"rewards": NonNullable<Json>,"time_taken_seconds": number,"total_questions": number,"unanswered_count": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attempt_id": string,"category_id": string,"correct_count": number,"created_at"?: string,"incorrect_count": number,"passed": boolean,"percentage": number,"points_earned"?: number,"quiz_id": string,"rewards"?: NonNullable<Json>,"time_taken_seconds": number,"total_questions": number,"unanswered_count": number,"user_id": string
                  }
                  Update: {
                    "attempt_id"?: string,"category_id"?: string,"correct_count"?: number,"created_at"?: string,"incorrect_count"?: number,"passed"?: boolean,"percentage"?: number,"points_earned"?: number,"quiz_id"?: string,"rewards"?: NonNullable<Json>,"time_taken_seconds"?: number,"total_questions"?: number,"unanswered_count"?: number,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "quiz_results_attempt_id_fkey"
      columns: ["attempt_id"]
isOneToOne: true
      referencedRelation: "quiz_attempts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quiz_results_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quiz_results_quiz_id_fkey"
      columns: ["quiz_id"]
isOneToOne: false
      referencedRelation: "quizzes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quiz_results_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"quizzes": {
                  Row: {
                    "allow_retry": boolean,"category_id": string,"cover_image_path": string | null,"created_at": string,"created_by": string | null,"description": string,"difficulty": Database["public"]['Enums']["difficulty_level"],"estimated_minutes": number,"feedback_mode": Database["public"]['Enums']["feedback_mode"],"id": string,"max_attempts": number | null,"mode": Database["public"]['Enums']["quiz_mode"],"passing_score": number,"published_at": string | null,"question_count": number | null,"scholarly_approach": string | null,"show_explanations": boolean,"shuffle_options": boolean,"shuffle_questions": boolean,"status": Database["public"]['Enums']["quiz_status"],"subcategory_id": string | null,"time_limit_seconds": number | null,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "allow_retry"?: boolean,"category_id": string,"cover_image_path"?: string | null,"created_at"?: string,"created_by"?: string | null,"description"?: string,"difficulty"?: Database["public"]['Enums']["difficulty_level"],"estimated_minutes"?: number,"feedback_mode"?: Database["public"]['Enums']["feedback_mode"],"id"?: string,"max_attempts"?: number | null,"mode"?: Database["public"]['Enums']["quiz_mode"],"passing_score"?: number,"published_at"?: string | null,"question_count"?: number | null,"scholarly_approach"?: string | null,"show_explanations"?: boolean,"shuffle_options"?: boolean,"shuffle_questions"?: boolean,"status"?: Database["public"]['Enums']["quiz_status"],"subcategory_id"?: string | null,"time_limit_seconds"?: number | null,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "allow_retry"?: boolean,"category_id"?: string,"cover_image_path"?: string | null,"created_at"?: string,"created_by"?: string | null,"description"?: string,"difficulty"?: Database["public"]['Enums']["difficulty_level"],"estimated_minutes"?: number,"feedback_mode"?: Database["public"]['Enums']["feedback_mode"],"id"?: string,"max_attempts"?: number | null,"mode"?: Database["public"]['Enums']["quiz_mode"],"passing_score"?: number,"published_at"?: string | null,"question_count"?: number | null,"scholarly_approach"?: string | null,"show_explanations"?: boolean,"shuffle_options"?: boolean,"shuffle_questions"?: boolean,"status"?: Database["public"]['Enums']["quiz_status"],"subcategory_id"?: string | null,"time_limit_seconds"?: number | null,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "quizzes_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quizzes_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quizzes_subcategory_id_fkey"
      columns: ["subcategory_id"]
isOneToOne: false
      referencedRelation: "subcategories"
      referencedColumns: ["id"]
    }
                  ]
                },"roles": {
                  Row: {
                    "description": string,"name": Database["public"]['Enums']["app_role"]
                  }
                  ComputedFields: never
                  Insert: {
                    "description": string,"name": Database["public"]['Enums']["app_role"]
                  }
                  Update: {
                    "description"?: string,"name"?: Database["public"]['Enums']["app_role"]
                  }
                  Relationships: [
                    
                  ]
                },"student_answers": {
                  Row: {
                    "answer": NonNullable<Json>,"answered_at": string,"attempt_id": string,"id": string,"is_correct": boolean | null,"locked": boolean,"question_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "answer": NonNullable<Json>,"answered_at"?: string,"attempt_id": string,"id"?: string,"is_correct"?: boolean | null,"locked"?: boolean,"question_id": string
                  }
                  Update: {
                    "answer"?: NonNullable<Json>,"answered_at"?: string,"attempt_id"?: string,"id"?: string,"is_correct"?: boolean | null,"locked"?: boolean,"question_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "student_answers_attempt_id_fkey"
      columns: ["attempt_id"]
isOneToOne: false
      referencedRelation: "quiz_attempts"
      referencedColumns: ["id"]
    }
                  ]
                },"student_badges": {
                  Row: {
                    "awarded_at": string,"badge_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "awarded_at"?: string,"badge_id": string,"user_id": string
                  }
                  Update: {
                    "awarded_at"?: string,"badge_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "student_badges_badge_id_fkey"
      columns: ["badge_id"]
isOneToOne: false
      referencedRelation: "badges"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "student_badges_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"subcategories": {
                  Row: {
                    "category_id": string,"created_at": string,"description": string,"id": string,"is_archived": boolean,"name": string,"slug": string,"sort_order": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category_id": string,"created_at"?: string,"description"?: string,"id"?: string,"is_archived"?: boolean,"name": string,"slug": string,"sort_order"?: number,"updated_at"?: string
                  }
                  Update: {
                    "category_id"?: string,"created_at"?: string,"description"?: string,"id"?: string,"is_archived"?: boolean,"name"?: string,"slug"?: string,"sort_order"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "subcategories_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    }
                  ]
                },"user_roles": {
                  Row: {
                    "created_at": string,"granted_by": string | null,"role": Database["public"]['Enums']["app_role"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"granted_by"?: string | null,"role": Database["public"]['Enums']["app_role"],"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"granted_by"?: string | null,"role"?: Database["public"]['Enums']["app_role"],"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "user_roles_granted_by_fkey"
      columns: ["granted_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "user_roles_role_fkey"
      columns: ["role"]
isOneToOne: false
      referencedRelation: "roles"
      referencedColumns: ["name"]
    },{
      foreignKeyName: "user_roles_user_id_fkey"
      columns: ["user_id"]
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
            "admin_adjust_points":
{ Args: { "p_amount": number,"p_note": string,"p_user": string }; Returns: number
                           },
"admin_get_question":
{ Args: { "p_question": string }; Returns: Json
                           },
"admin_import_questions":
{ Args: { "p_quiz_id"?: string,"p_rows": Json }; Returns: Json
                           },
"admin_list_users":
{ Args: { "p_account_type"?: string,"p_limit"?: number,"p_offset"?: number,"p_role"?: string,"p_search"?: string,"p_status"?: string }; Returns: Json
                           },
"admin_overview":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"admin_reports":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"admin_save_question":
{ Args: { "p_payload": Json }; Returns: string
                           },
"admin_save_quiz":
{ Args: { "p_payload": Json }; Returns: string
                           },
"admin_set_question_status":
{ Args: { "p_notes"?: string,"p_question": string,"p_status": string }; Returns: undefined
                           },
"admin_set_quiz_questions":
{ Args: { "p_question_ids": (string)[],"p_quiz": string }; Returns: undefined
                           },
"admin_set_role":
{ Args: { "p_grant": boolean,"p_role": string,"p_user": string }; Returns: undefined
                           },
"admin_set_user_status":
{ Args: { "p_status": string,"p_user": string }; Returns: undefined
                           },
"bootstrap_admin":
{ Args: { "p_email": string }; Returns: string
                           },
"check_answer":
{ Args: { "p_answer": Json,"p_attempt_id": string,"p_question_id": string }; Returns: Json
                           },
"delete_my_account":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"generate_link_code":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"get_attempt":
{ Args: { "p_attempt_id": string }; Returns: Json
                           },
"get_attempt_review":
{ Args: { "p_attempt_id": string }; Returns: Json
                           },
"get_categories_overview":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"get_category_quizzes":
{ Args: { "p_slug": string }; Returns: Json
                           },
"get_child_report":
{ Args: { "p_child": string }; Returns: Json
                           },
"get_daily_challenge":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"get_leaderboard":
{ Args: { "p_limit"?: number,"p_period"?: string }; Returns: Json
                           },
"get_my_family":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"get_parent_overview":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"get_quiz_details":
{ Args: { "p_quiz_id": string }; Returns: Json
                           },
"get_student_dashboard":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"link_child":
{ Args: { "p_code": string }; Returns: Json
                           },
"mark_all_notifications_read":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"parent_delete_child_account":
{ Args: { "p_child": string }; Returns: undefined
                           },
"parent_unlink_child":
{ Args: { "p_child": string }; Returns: undefined
                           },
"parent_update_child":
{ Args: { "p_child": string,"p_settings": Json }; Returns: Json
                           },
"save_answer":
{ Args: { "p_answer": Json,"p_attempt_id": string,"p_question_id": string }; Returns: Json
                           },
"start_attempt":
{ Args: { "p_daily_challenge_id"?: string,"p_quiz_id": string }; Returns: string
                           },
"submit_attempt":
{ Args: { "p_attempt_id": string }; Returns: Json
                           }
          }
          Enums: {
            "account_type": "student"|"parent","app_role": "student"|"parent"|"reviewer"|"admin","attempt_status": "in_progress"|"submitted","badge_tier": "bronze"|"silver"|"gold","consent_status": "not_required"|"guardian_confirmed"|"parent_verified","content_status": "draft"|"under_review"|"approved"|"published"|"archived","difficulty_level": "beginner"|"easy"|"intermediate"|"advanced"|"expert","feedback_mode": "end_of_quiz"|"immediate","points_reason": "quiz_correct"|"quiz_completion"|"quiz_pass"|"perfect_score"|"daily_challenge"|"weekly_goal"|"streak_milestone"|"badge"|"admin_adjustment","question_type": "single_choice"|"multiple_choice"|"true_false"|"fill_blank"|"matching"|"arabic_completion","quiz_mode": "test"|"practice","quiz_status": "draft"|"published"|"archived","user_status": "active"|"suspended"|"paused"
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
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "account_type": ["student", "parent"],"app_role": ["student", "parent", "reviewer", "admin"],"attempt_status": ["in_progress", "submitted"],"badge_tier": ["bronze", "silver", "gold"],"consent_status": ["not_required", "guardian_confirmed", "parent_verified"],"content_status": ["draft", "under_review", "approved", "published", "archived"],"difficulty_level": ["beginner", "easy", "intermediate", "advanced", "expert"],"feedback_mode": ["end_of_quiz", "immediate"],"points_reason": ["quiz_correct", "quiz_completion", "quiz_pass", "perfect_score", "daily_challenge", "weekly_goal", "streak_milestone", "badge", "admin_adjustment"],"question_type": ["single_choice", "multiple_choice", "true_false", "fill_blank", "matching", "arabic_completion"],"quiz_mode": ["test", "practice"],"quiz_status": ["draft", "published", "archived"],"user_status": ["active", "suspended", "paused"]
          }
        }
} as const
