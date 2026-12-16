type JsonSchema = Record<string, unknown>;
type TableSchema = { properties: Record<string, JsonSchema>; required: string[] };
const text = (maxLength?: number): JsonSchema => ({ type: "string", ...(maxLength ? { maxLength } : {}) });
const uuid: JsonSchema = { type: "string", format: "uuid" };
const timestamp: JsonSchema = { type: "string", format: "date-time" };
const integer = (minimum?: number): JsonSchema => ({ type: "integer", ...(minimum !== undefined ? { minimum } : {}) });
const number = (minimum?: number, maximum?: number): JsonSchema => ({ type: "number", ...(minimum !== undefined ? { minimum } : {}), ...(maximum !== undefined ? { maximum } : {}) });
const boolean: JsonSchema = { type: "boolean" };
const jsonObject: JsonSchema = { type: "object", additionalProperties: true };
const stringArray: JsonSchema = { type: "array", items: text() };
const objectArray: JsonSchema = { type: "array", items: jsonObject };
const nullable = (schema: JsonSchema): JsonSchema => ({ ...schema, nullable: true });
const curriculumValues = ["Egyptian Thanaweya Amma", "Cambridge IGCSE / A-Level", "International Baccalaureate", "American Diploma / SAT", "Canadian curriculum", "French Baccalauréat", "German Abitur"];

export const tableRequestSchemas: Record<string, TableSchema> = {
  profiles: { properties: { id: uuid, full_name: text(120), role: { type: "string", enum: ["student", "teacher", "admin"] }, account_status: { type: "string", enum: ["active", "suspended"] }, created_at: timestamp, updated_at: timestamp }, required: ["id"] },
  teacher_profiles: { properties: { user_id: uuid, verification_status: { type: "string", enum: ["pending", "under_review", "verified", "rejected", "suspended"] }, bio: text(1200), credentials: objectArray, reviewed_by: nullable(uuid), reviewed_at: nullable(timestamp), created_at: timestamp }, required: ["user_id"] },
  courses: { properties: { id: uuid, teacher_id: uuid, title: text(160), description: text(5000), subject: text(100), curriculum: { type: "string", enum: curriculumValues }, grade: text(50), delivery_type: { type: "string", enum: ["recorded", "live_only", "hybrid"] }, status: { type: "string", enum: ["draft", "published", "archived"] }, course_price: number(0), starts_at: timestamp, ends_at: timestamp, created_at: timestamp, updated_at: timestamp, moderation_status: { type: "string", enum: ["clear", "flagged", "removed"] }, moderation_reason: nullable(text(1000)), moderated_at: nullable(timestamp), moderated_by: nullable(uuid) }, required: ["teacher_id", "title", "subject", "curriculum", "grade", "delivery_type", "starts_at", "ends_at"] },
  entitlements: { properties: { id: uuid, purchase_id: uuid, student_id: uuid, course_id: nullable(uuid), lecture_id: nullable(uuid), live_session_id: nullable(uuid), granted_at: timestamp, revoked_at: nullable(timestamp) }, required: ["purchase_id", "student_id"] },
  lecture_assets: { properties: { lecture_id: uuid, video_url: nullable({ type: "string", format: "uri" }), materials: objectArray }, required: ["lecture_id"] },
  lectures: { properties: { id: uuid, course_id: uuid, title: text(160), description: text(5000), sequence_number: integer(1), published_at: nullable(timestamp), completion_window_hours: integer(1), status: { type: "string", enum: ["draft", "published", "archived"] }, created_at: timestamp, price: number(0) }, required: ["course_id", "title", "sequence_number"] },
  learning_progress: { properties: { student_id: uuid, lecture_id: uuid, watched_seconds: integer(0), video_duration_seconds: integer(0), completed_at: nullable(timestamp), updated_at: timestamp }, required: ["student_id", "lecture_id"] },
  live_session_links: { properties: { session_id: uuid, meeting_url: { type: "string", format: "uri" } }, required: ["session_id", "meeting_url"] },
  live_sessions: { properties: { id: uuid, course_id: uuid, title: text(160), starts_at: timestamp, ends_at: timestamp, session_price: number(0), status: { type: "string", enum: ["scheduled", "cancelled", "completed"] }, created_at: timestamp, description: text(5000) }, required: ["course_id", "title", "starts_at", "ends_at"] },
  notifications: { properties: { id: uuid, user_id: uuid, title: text(160), body: text(2000), href: nullable(text(2000)), read_at: nullable(timestamp), created_at: timestamp }, required: ["user_id", "title", "body"] },
  purchases: { properties: { id: uuid, student_id: uuid, course_id: nullable(uuid), lecture_id: nullable(uuid), live_session_id: nullable(uuid), purchase_type: { type: "string", enum: ["course", "lecture", "live_session"] }, amount: number(0), currency: text(3), payment_status: { type: "string", enum: ["pending", "paid", "failed", "refunded"] }, provider: text(80), provider_reference: nullable(text(200)), created_at: timestamp, paid_at: nullable(timestamp) }, required: ["student_id", "purchase_type", "amount"] },
  quiz_attempts: { properties: { id: uuid, quiz_id: uuid, student_id: uuid, score: number(0, 100), passed: boolean, answers: jsonObject, attempted_at: timestamp }, required: ["quiz_id", "student_id", "score", "passed"] },
  quiz_questions: { properties: { id: uuid, quiz_id: uuid, prompt: text(2000), options: { type: "array", minItems: 2, items: text(500) }, points: { type: "number", minimum: 0, not: { maximum: 0 } }, sequence_number: integer(1) }, required: ["quiz_id", "prompt", "options", "sequence_number"] },
  quizzes: { properties: { id: uuid, course_id: uuid, lecture_id: nullable(uuid), title: text(160), is_prerequisite: boolean, passing_score: number(0, 100), retakes_allowed: integer(0), published: boolean, created_at: timestamp, due_at: nullable(timestamp) }, required: ["course_id", "title"] },
  reviews: { properties: { id: uuid, course_id: uuid, student_id: uuid, rating: { type: "integer", minimum: 1, maximum: 5 }, body: text(2000), moderation_status: { type: "string", enum: ["pending", "approved", "rejected", "flagged"] }, created_at: timestamp }, required: ["course_id", "student_id", "rating"] },
  student_profiles: { properties: { user_id: uuid, curriculum: nullable({ type: "string", enum: curriculumValues }), grade: nullable(text(50)), subjects: stringArray, updated_at: timestamp }, required: ["user_id"] },
  support_requests: { properties: { id: uuid, student_id: uuid, course_id: uuid, teacher_id: uuid, subject: text(160), message: text(4000), status: { type: "string", enum: ["open", "in_progress", "resolved", "closed"] }, created_at: timestamp, updated_at: timestamp }, required: ["student_id", "course_id", "teacher_id", "subject", "message"] },
};

const gradeValues = ["Grade 9", "Grade 10", "Grade 11", "Grade 12", "A-Level Year 1", "A-Level Year 2"];
const subjectValues = ["Mathematics", "Biology", "Physics", "Chemistry", "English"];
const enumFilters: Record<string, Record<string, string[]>> = {
  profiles: { role: ["student", "teacher", "admin"], account_status: ["active", "suspended"] },
  teacher_profiles: { verification_status: ["pending", "under_review", "verified", "rejected", "suspended"] },
  courses: { curriculum: curriculumValues, grade: gradeValues, subject: subjectValues, delivery_type: ["recorded", "live_only", "hybrid"], status: ["draft", "published", "archived"], moderation_status: ["clear", "flagged", "removed"] },
  lectures: { status: ["draft", "published", "archived"] },
  live_sessions: { status: ["scheduled", "cancelled", "completed"] },
  purchases: { purchase_type: ["course", "lecture", "live_session"], payment_status: ["pending", "paid", "failed", "refunded"] },
  quizzes: { is_prerequisite: ["true", "false"], published: ["true", "false"] },
  reviews: { moderation_status: ["pending", "approved", "rejected", "flagged"] },
  support_requests: { status: ["open", "in_progress", "resolved", "closed"] },
};

const filterPattern = "^(eq|neq|gt|gte|lt|lte|like|ilike|is|in|cs|cd|ov|sl|sr|nxl|nxr|adj|not\\.(eq|neq|gt|gte|lt|lte|like|ilike|is|in|cs|cd|ov|sl|sr|nxl|nxr|adj))\\..+$";
const nonEqualityFilterPattern = "^(?!(?:eq\\.).+)(?:neq|gt|gte|lt|lte|like|ilike|is|in|cs|cd|ov|sl|sr|nxl|nxr|adj|not\\.(eq|neq|gt|gte|lt|lte|like|ilike|is|in|cs|cd|ov|sl|sr|nxl|nxr|adj))\\..+$";

export function tableQuerySchema(table: string): JsonSchema {
  const definition = tableRequestSchemas[table];
  if (!definition) return { type: "object", additionalProperties: true };
  const properties: Record<string, JsonSchema> = {
    select: { type: "string", description: "Comma-separated columns and relationships to return." },
    order: { type: "string", description: "Column and direction, for example created_at.desc." },
    limit: { type: "integer", minimum: 0, description: "Maximum number of rows." },
    offset: { type: "integer", minimum: 0, description: "Number of rows to skip." },
    on_conflict: { type: "string", description: "Comma-separated columns used for an upsert conflict target." },
    or: { type: "string", description: "PostgREST filter expression." },
    and: { type: "string", description: "PostgREST filter expression." },
  };
  for (const [field, schema] of Object.entries(definition.properties)) {
    const valid = enumFilters[table]?.[field];
    const operators: JsonSchema = { type: "string", pattern: valid ? nonEqualityFilterPattern : filterPattern, description: "PostgREST filter value, such as eq.<value>, in.(value1,value2), or not.is.null." };
    properties[field] = valid
      ? { anyOf: [{ type: "string", enum: valid.map((value) => `eq.${value}`) }, operators], description: `Filter by ${field}. Choose an equality value or use a supported PostgREST operator.` }
      : operators;
    void schema;
  }
  return { type: "object", properties, additionalProperties: true };
}

export function tableBodySchema(table: string, method: string): JsonSchema | undefined {
  if (method !== "POST" && method !== "PATCH" && method !== "PUT") return undefined;
  const definition = tableRequestSchemas[table];
  if (!definition) return { type: "object", additionalProperties: true };
  const objectSchema: JsonSchema = {
    type: "object",
    properties: definition.properties,
    additionalProperties: false,
    ...(method === "POST" ? { required: definition.required } : {}),
  };
  return method === "POST" ? { anyOf: [objectSchema, { type: "array", items: objectSchema }] } : objectSchema;
}

const uuidArgument = { type: "string", format: "uuid" };
const requiredObject = (properties: Record<string, JsonSchema>, required: string[]): JsonSchema => ({ type: "object", properties, required, additionalProperties: false });
const optionalNullableUuid = nullable(uuidArgument);

export const functionRequestSchemas: Record<string, JsonSchema> = {
  admin_list_accounts: requiredObject({ p_search: nullable(text(300)), p_role: { type: "string", nullable: true, enum: ["student", "teacher", null] } }, []),
  admin_remove_review: requiredObject({ p_review_id: uuidArgument }, ["p_review_id"]),
  admin_moderate_course: requiredObject({ p_course_id: uuidArgument, p_action: { type: "string", enum: ["flag", "unflag", "remove"] }, p_reason: { type: "string", minLength: 4, maxLength: 1000 } }, ["p_course_id", "p_action", "p_reason"]),
  admin_set_account_status: requiredObject({ p_user_id: uuidArgument, p_status: { type: "string", enum: ["active", "suspended"] } }, ["p_user_id", "p_status"]),
  auto_verify_teacher_application: requiredObject({}, []),
  create_simulated_purchase: requiredObject({ p_purchase_type: { type: "string", enum: ["course", "lecture", "live_session"] }, p_course_id: optionalNullableUuid, p_lecture_id: optionalNullableUuid, p_live_session_id: optionalNullableUuid }, ["p_purchase_type"]),
  lecture_deadline: requiredObject({ p_student_id: uuidArgument, p_lecture_id: uuidArgument }, ["p_student_id", "p_lecture_id"]),
  mark_notification_read: requiredObject({ p_notification_id: uuidArgument }, ["p_notification_id"]),
  record_lecture_progress: requiredObject({ p_lecture_id: uuidArgument, p_watched_seconds: integer(0), p_video_duration_seconds: integer(0) }, ["p_lecture_id", "p_watched_seconds", "p_video_duration_seconds"]),
  request_teacher_payout: requiredObject({ p_amount: { type: "number", minimum: 0, not: { maximum: 0 } } }, ["p_amount"]),
  review_teacher_application: requiredObject({ p_teacher_id: uuidArgument, p_decision: { type: "string", enum: ["verified", "rejected"] } }, ["p_teacher_id", "p_decision"]),
  save_quiz_question: requiredObject({ p_quiz_id: uuidArgument, p_prompt: { type: "string", minLength: 1, maxLength: 2000 }, p_options: { type: "array", minItems: 2, items: text(500) }, p_correct_option: integer(0), p_points: { type: "number", minimum: 0, not: { maximum: 0 } }, p_sequence_number: integer(1), p_question_id: { ...optionalNullableUuid } }, ["p_quiz_id", "p_prompt", "p_options", "p_correct_option"]),
  report_course_review: requiredObject({ p_review_id: uuidArgument }, ["p_review_id"]),
  simulate_payment: requiredObject({ p_purchase_id: uuidArgument, p_succeeds: boolean }, ["p_purchase_id", "p_succeeds"]),
  simulate_refund: requiredObject({ p_purchase_id: uuidArgument }, ["p_purchase_id"]),
  submit_quiz_attempt: requiredObject({ p_quiz_id: uuidArgument, p_answers: { type: "object", additionalProperties: { type: "integer", minimum: 0 } } }, ["p_quiz_id", "p_answers"]),
  teacher_earnings_snapshot: requiredObject({}, []),
  update_teacher_bio: requiredObject({ p_bio: { type: "string", minLength: 1, maxLength: 1200 } }, ["p_bio"]),
};
