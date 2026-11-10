from django.db import models
class CustomStatus(models.Model):
    id = models.IntegerField(primary_key=True)
    status = models.TextField()
    creator = models.TextField()

    class Meta:
        db_table = "customstatus"
        ordering = ["creator", "status"]

    def __str__(self):
        return self.status