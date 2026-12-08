from django.contrib import admin
from django.utils import timezone
from django.utils.html import format_html

from schedule.helpers import TIMES

from .models import Show
from .show_filter import ShowFilter


@admin.register(Show)
class ShowAdmin(admin.ModelAdmin):
    search_fields = ["title", "info"]
    list_filter = [ShowFilter, "active"]
    list_display = [
        "title",
        "date",
        "start_time",
        "get_formatted_end_time",
    ]
    actions = [
        "mark_shows_active",
        "mark_shows_inactive",
    ]

    date_hierarchy = "date"
    exclude = ('info', 'show_image', 'show_flyer')

    @admin.action(description="Mark selected shows as active")
    def mark_shows_active(self, request, queryset):
        queryset.update(active=True)

    @admin.action(description="Mark selected shows as inactive")
    def mark_shows_inactive(self, request, queryset):
        queryset.update(active=False)

    @admin.display(description="End Time")
    def get_formatted_end_time(self, obj):
        """
        Return the show's end time formatted using the TIMES choices.
        """

        if not obj.end_date_time:
            return None

        end_time = timezone.localtime(obj.end_date_time)

        return dict(TIMES).get(
            end_time.hour,
            end_time.strftime("%-I %p"),
        )