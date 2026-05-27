from django.db import models


class CollectedCard(models.Model):
    card_id = models.CharField(max_length=100, unique=True)
    name = models.CharField(max_length=255)
    image_small = models.URLField(blank=True)
    image_large = models.URLField(blank=True)
    set_name = models.CharField(max_length=255, blank=True)
    types = models.JSONField(default=list)
    rarity = models.CharField(max_length=100, blank=True)
    added_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-added_at"]

    def __str__(self):
        return self.name

