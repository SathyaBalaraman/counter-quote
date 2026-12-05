using CounterQuote.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace CounterQuote.Api.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<Job> Jobs => Set<Job>();
    public DbSet<Material> Materials => Set<Material>();

    // SQLite doesn't store the time zone, so mark dates as UTC when reading.
    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Job>().Property(j => j.CreatedDate)
            .HasConversion(v => v, v => DateTime.SpecifyKind(v, DateTimeKind.Utc));
        modelBuilder.Entity<Job>().Property(j => j.Quality).HasDefaultValue("Budget");
        modelBuilder.Entity<Job>().Property(j => j.Shape).HasDefaultValue("Rectangle");
        modelBuilder.Entity<Job>().Property(j => j.EdgeFinish).HasDefaultValue("Eased");
        modelBuilder.Entity<Job>().Property(j => j.SinkType).HasDefaultValue("None");
        modelBuilder.Entity<Job>().Property(j => j.InstallationArea).HasDefaultValue("Kitchen");
        modelBuilder.Entity<Job>().Property(j => j.UpdatedDate)
            .HasConversion(v => v, v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : v);
        modelBuilder.Entity<Material>().HasIndex(m => m.Name).IsUnique();
        modelBuilder.Entity<Material>().HasData(
            new Material { Id = 1, Name = "Granite" },
            new Material { Id = 2, Name = "Quartz" },
            new Material { Id = 3, Name = "Marble" });
    }
}
