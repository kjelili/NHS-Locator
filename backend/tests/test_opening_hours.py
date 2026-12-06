from datetime import datetime, timezone

from app.models.facility import DayHours, OperatingHours


def utc(*args):
    return datetime(*args, tzinfo=timezone.utc)


def weekday_hours(open_time="09:00", close_time="17:00"):
    days = ["monday", "tuesday", "wednesday", "thursday", "friday"]
    return OperatingHours(**{d: DayHours(day=d, open_time=open_time, close_time=close_time) for d in days})


def test_open_and_closed_on_weekday():
    hours = weekday_hours()
    assert hours.is_open_now(utc(2026, 1, 5, 10, 0))  # Monday
    assert not hours.is_open_now(utc(2026, 1, 5, 17, 0))  # closing time is exclusive
    assert not hours.is_open_now(utc(2026, 1, 10, 10, 0))  # Saturday


def test_uses_uk_time_during_bst():
    hours = weekday_hours()
    # 08:30 UTC in July is 09:30 BST -> open
    assert hours.is_open_now(utc(2026, 7, 6, 8, 30))
    # 16:30 UTC in July is 17:30 BST -> closed
    assert not hours.is_open_now(utc(2026, 7, 6, 16, 30))


def test_overnight_hours():
    hours = OperatingHours(monday=DayHours(day="Monday", open_time="20:00", close_time="02:00"))
    assert hours.is_open_now(utc(2026, 1, 5, 23, 0))  # Monday night
    assert hours.is_open_now(utc(2026, 1, 6, 1, 30))  # early Tuesday
    assert not hours.is_open_now(utc(2026, 1, 6, 3, 0))


def test_24_hours():
    hours = OperatingHours(sunday=DayHours(day="Sunday", is_24_hours=True))
    assert hours.is_open_now(utc(2026, 1, 11, 3, 0))
