package com.insania.attendance.data.remote

import com.google.gson.JsonElement

data class UserDto(
    val id: Long? = null,
    val name: String? = null,
    val email: String? = null,
    val username: String? = null,
    val role: String? = null,
    val department: String? = null,
    val active: Boolean? = null,
    val must_change_password: Boolean? = null,
    val permissions: List<String>? = null,
) {
    fun can(p: String) = permissions?.contains(p) == true
}

data class LoginData(val token: String? = null, val user: UserDto? = null)

data class RosterEmployeeDto(
    val id: Long = 0,
    val employee_no: String? = null,
    val name_en: String? = null,
    val name_ar: String? = null,
    val department: String? = null,
    val position: String? = null,
    val card: String? = null,
    val face: Boolean? = null,
    val shift_start: String? = null,
    val shift_end: String? = null,
    val grace_minutes: Int? = null,
    val work_days: List<Int>? = null,
    val reference_photo: String? = null,
)

data class ClockedDto(val employee_id: Long = 0, val clock_in: String? = null, val clock_out: String? = null)

data class RosterSettingsDto(val cutoff_time: String? = null, val notify_hr: Boolean? = null, val closed_today: Boolean? = null)

data class RosterTodayDto(
    val date: String? = null,
    val holiday: String? = null,
    val holiday_ar: String? = null,
    val clocked: List<ClockedDto>? = null,
)

data class RosterDto(
    val employees: List<RosterEmployeeDto>? = null,
    val server_time: String? = null,
    val timezone: String? = null,
    val settings: RosterSettingsDto? = null,
    val today: RosterTodayDto? = null,
)

data class ScanAnswer(
    val direction: String? = null,
    val time_in: String? = null,
    val time_out: String? = null,
    val late_minutes: Int? = null,
    val duplicate: Boolean? = null,
    val scanned_at: String? = null,
)

data class EmployeeDto(
    val id: Long = 0,
    val employee_no: String? = null,
    val name_en: String? = null,
    val name_ar: String? = null,
    val position: String? = null,
    val department: String? = null,
    val status: String? = null,
    val has_face: Boolean? = null,
    val linked: Boolean? = null,
    val shift_start: String? = null,
    val shift_end: String? = null,
)

/** One day row. `holiday` and `leave` may be text or an object, so they stay raw. */
data class DayDto(
    val date: String? = null,
    val weekday: Int? = null,
    val workday: Boolean? = null,
    val status: String? = null,
    val holiday: JsonElement? = null,
    val leave: JsonElement? = null,
    val clock_in: String? = null,
    val clock_out: String? = null,
    val late: Int? = null,
    val early: Int? = null,
    val overtime: Int? = null,
    val worked: Int? = null,
    val record_id: Long? = null,
    val in_photo: Boolean? = null,
    val out_photo: Boolean? = null,
    val note: String? = null,
    val no_clock_out: Boolean? = null,
)

data class TotalsDto(
    val present: Int? = null,
    val late_days: Int? = null,
    val late_minutes: Int? = null,
    val early_minutes: Int? = null,
    val overtime_minutes: Int? = null,
    val absent: Int? = null,
    val leave_paid: Int? = null,
    val leave_unpaid: Int? = null,
    val excused: Int? = null,
    val worked_minutes: Int? = null,
    val no_clock_out: Int? = null,
)

data class MonthDto(
    val month: String? = null,
    val days: List<DayDto>? = null,
    val totals: TotalsDto? = null,
    val working_days: Int? = null,
)

data class MeDto(
    val employee: EmployeeDto? = null,
    val today: DayDto? = null,
    val month: MonthDto? = null,
    val now: String? = null,
    val timezone: String? = null,
    val require_photo: Boolean? = null,
)

data class RecordsDto(val employee: EmployeeDto? = null, val month: String? = null, val days: List<DayDto>? = null, val totals: TotalsDto? = null, val working_days: Int? = null)

data class TimeRequestDto(
    val id: Long = 0,
    val date: String? = null,
    val clock_in: String? = null,
    val clock_out: String? = null,
    val note: String? = null,
    val status: String? = null,
)

/** Text of a loosely typed holiday/leave value ("Eid", or {name: "Eid"}). */
fun JsonElement?.label(): String? {
    if (this == null || isJsonNull) return null
    if (isJsonPrimitive) return asString.takeIf { it.isNotBlank() }
    if (isJsonObject) {
        val o = asJsonObject
        for (k in listOf("name", "title", "name_en", "type", "label")) o.get(k)?.takeIf { it.isJsonPrimitive }?.let { return it.asString }
    }
    return null
}
