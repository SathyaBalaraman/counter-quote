using CounterQuote.Api.Controllers;
using CounterQuote.Api.Data;
using CounterQuote.Api.Models;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Microsoft.AspNetCore.Mvc;

namespace CounterQuote.Api.Tests;

public class JobsControllerTests : IDisposable
{
    private readonly SqliteConnection _connection = new("Data Source=:memory:");

    public JobsControllerTests()
    {
        _connection.Open();
        using AppDbContext db = CreateDb();
        db.Database.Migrate();
    }

    public void Dispose() => _connection.Dispose();

    private AppDbContext CreateDb() => new(new DbContextOptionsBuilder<AppDbContext>().UseSqlite(_connection).Options);

    [Fact]
    public async Task Created_job_can_be_read_back()
    {
        using (AppDbContext db = CreateDb())
            await new JobsController(db).Create(new Job { CustomerName = "Rivera", Material = "Quartz" });

        using AppDbContext readDb = CreateDb();
        Job job = Assert.Single(await new JobsController(readDb).GetAll());
        Assert.Equal("Rivera", job.CustomerName);
        Assert.Equal("Quartz", job.Material);
    }

    [Fact]
    public async Task Updating_a_job_saves_the_changes_and_keeps_its_created_date()
    {
        using AppDbContext db = CreateDb();
        db.Jobs.Add(new Job { CustomerName = "Rivera", Material = "Quartz", CreatedDate = new DateTime(2026, 1, 2) });
        db.SaveChanges();
        int id = db.Jobs.Single().Id;

        await new JobsController(db).Update(id, new Job { CustomerName = "Rivera", Material = "Marble" });

        using AppDbContext readDb = CreateDb();
        Job job = readDb.Jobs.Single();
        Assert.Equal("Marble", job.Material);
        Assert.Equal(new DateTime(2026, 1, 2), job.CreatedDate);
    }

    [Fact]
    public async Task Rectangle_design_survives_create_and_update_in_separate_contexts()
    {
        int id;
        using (var db = CreateDb())
        {
            await new JobsController(db).Create(new Job { CustomerName = "Design test", Material = "Granite", Quality = "Premium", LengthInches = 120.5, DepthInches = 24 });
            id = db.Jobs.Single().Id;
        }
        using (var db = CreateDb())
        {
            var job = db.Jobs.Single();
            Assert.Equal("Premium", job.Quality);
            Assert.Equal(120.5, job.LengthInches);
            Assert.Equal(24, job.DepthInches);
            await new JobsController(db).Update(id, new Job { CustomerName = job.CustomerName, Material = "Quartz", Quality = "Mid-range", LengthInches = 60, DepthInches = 30.5 });
        }
        using var readDb = CreateDb();
        var updated = readDb.Jobs.Single();
        Assert.Equal("Mid-range", updated.Quality);
        Assert.Equal(60, updated.LengthInches);
        Assert.Equal(30.5, updated.DepthInches);
    }

    [Fact]
    public void Rectangle_validation_rejects_invalid_dimensions_and_quality()
    {
        foreach (var job in new[] {
            new Job { CustomerName = "Test", LengthInches = 120 },
            new Job { CustomerName = "Test", LengthInches = 0, DepthInches = 24 },
            new Job { CustomerName = "Test", LengthInches = -1, DepthInches = 24 },
            new Job { CustomerName = "Test", Quality = "Unknown" },
        })
        {
            var results = new List<System.ComponentModel.DataAnnotations.ValidationResult>();
            Assert.False(System.ComponentModel.DataAnnotations.Validator.TryValidateObject(job, new(job), results, true));
        }
    }

    [Fact]
    public void Migrating_an_existing_database_preserves_jobs_without_inventing_measurements()
    {
        using var connection = new SqliteConnection("Data Source=:memory:");
        connection.Open();
        using var db = new AppDbContext(new DbContextOptionsBuilder<AppDbContext>().UseSqlite(connection).Options);
        db.GetService<IMigrator>().Migrate("20261124232709_Initial");
        db.Database.ExecuteSqlRaw("INSERT INTO Jobs (CustomerName, Material, CreatedDate) VALUES ('Existing customer', 'Granite', '2026-01-02 00:00:00')");
        db.Database.Migrate();
        var job = Assert.Single(db.Jobs.ToList());
        Assert.Equal("Existing customer", job.CustomerName);
        Assert.Equal("Budget", job.Quality);
        Assert.Null(job.LengthInches);
        Assert.Null(job.DepthInches);
        Assert.Equal("Rectangle", job.Shape);
        Assert.Null(job.LeftReturnInches);
        Assert.Null(job.RightReturnInches);
        Assert.Equal("Eased", job.EdgeFinish);
        Assert.Equal(0, job.ExposedEdgeMask);
        Assert.Equal(0, job.RoundedCornerMask);
        Assert.Equal("None", job.SinkType);
        Assert.Null(job.SinkWidthInches);
        Assert.Null(job.SinkDepthInches);
        Assert.Null(job.SinkOffsetInches);
        Assert.Equal("", job.ProjectLocation);
        Assert.Equal("Kitchen", job.InstallationArea);
        Assert.Equal("", job.JobNotes);
    }

    [Theory]
    [InlineData("L", 84d, null)]
    [InlineData("U", 84d, 60d)]
    public async Task Shape_and_returns_survive_create_update_and_reopen(string shape, double left, double? right)
    {
        int id;
        using (var db = CreateDb())
        {
            await new JobsController(db).Create(new Job { CustomerName = "Shape test", Material = "Granite", Shape = shape, LengthInches = 120, DepthInches = 24, LeftReturnInches = left, RightReturnInches = right });
            id = db.Jobs.Single().Id;
        }
        using (var db = CreateDb())
        {
            var job = db.Jobs.Single();
            Assert.Equal(shape, job.Shape);
            Assert.Equal(left, job.LeftReturnInches);
            Assert.Equal(right, job.RightReturnInches);
            await new JobsController(db).Update(id, new Job { CustomerName = job.CustomerName, Material = job.Material, Shape = "Rectangle", LengthInches = 60, DepthInches = 24 });
        }
        using var readDb = CreateDb();
        var updated = readDb.Jobs.Single();
        Assert.Equal("Rectangle", updated.Shape);
        Assert.Null(updated.LeftReturnInches);
        Assert.Null(updated.RightReturnInches);
    }

    [Theory]
    [InlineData("U", 48d, 84d, 84d)]
    [InlineData("L", 120d, 24d, null)]
    [InlineData("U", 120d, 84d, null)]
    [InlineData("Rectangle", 120d, 84d, null)]
    [InlineData("Triangle", 120d, null, null)]
    public void Invalid_shape_layouts_fail_validation(string shape, double width, double? left, double? right)
    {
        var job = new Job { CustomerName = "Test", Shape = shape, LengthInches = width, DepthInches = 24, LeftReturnInches = left, RightReturnInches = right };
        var results = new List<System.ComponentModel.DataAnnotations.ValidationResult>();
        Assert.False(System.ComponentModel.DataAnnotations.Validator.TryValidateObject(job, new(job), results, true));
    }

    [Fact]
    public async Task Edge_finish_and_selections_survive_create_and_update()
    {
        int id;
        using (var db = CreateDb())
        {
            await new JobsController(db).Create(new Job { CustomerName = "Edge test", Material = "Granite", LengthInches = 120, DepthInches = 24, EdgeFinish = "Bevel", ExposedEdgeMask = 5 });
            id = db.Jobs.Single().Id;
        }
        using (var db = CreateDb())
        {
            var job = db.Jobs.Single();
            Assert.Equal("Bevel", job.EdgeFinish);
            Assert.Equal(5, job.ExposedEdgeMask);
            job.EdgeFinish = "Bullnose";
            job.ExposedEdgeMask = 1;
            await new JobsController(db).Update(id, job);
        }
        using var readDb = CreateDb();
        Assert.Equal("Bullnose", readDb.Jobs.Single().EdgeFinish);
        Assert.Equal(1, readDb.Jobs.Single().ExposedEdgeMask);
    }

    [Theory]
    [InlineData("Rectangle", "Bevel", 16)]
    [InlineData("L", "Bevel", 64)]
    [InlineData("U", "Bevel", 256)]
    [InlineData("Rectangle", "Bevel", -1)]
    [InlineData("Rectangle", "Unknown", 1)]
    public void Invalid_edge_options_fail_validation(string shape, string finish, int mask)
    {
        var job = new Job { CustomerName = "Test", Shape = shape, EdgeFinish = finish, ExposedEdgeMask = mask, LengthInches = 120, DepthInches = 24, LeftReturnInches = shape == "Rectangle" ? null : 84, RightReturnInches = shape == "U" ? 84 : null };
        var results = new List<System.ComponentModel.DataAnnotations.ValidationResult>();
        Assert.False(System.ComponentModel.DataAnnotations.Validator.TryValidateObject(job, new(job), results, true));
    }

    [Theory]
    [InlineData("Rectangle", 3)]
    [InlineData("L", 55)]
    [InlineData("U", 207)]
    public async Task Outside_corner_selections_survive_save_and_update(string shape, int mask)
    {
        int id;
        using (var db = CreateDb())
        {
            var job = new Job { CustomerName = "Corner test", Material = "Granite", Shape = shape, LengthInches = 120, DepthInches = 24, LeftReturnInches = shape == "Rectangle" ? null : 84, RightReturnInches = shape == "U" ? 84 : null, RoundedCornerMask = mask };
            var errors = new List<System.ComponentModel.DataAnnotations.ValidationResult>();
            Assert.True(System.ComponentModel.DataAnnotations.Validator.TryValidateObject(job, new(job), errors, true));
            await new JobsController(db).Create(job);
            id = job.Id;
        }
        using (var db = CreateDb())
        {
            var job = db.Jobs.Single();
            Assert.Equal(mask, job.RoundedCornerMask);
            var changes = new Job { CustomerName = job.CustomerName, Material = job.Material, Shape = job.Shape, LengthInches = job.LengthInches, DepthInches = job.DepthInches, LeftReturnInches = job.LeftReturnInches, RightReturnInches = job.RightReturnInches, RoundedCornerMask = 0 };
            await new JobsController(db).Update(id, changes);
        }
        using var readDb = CreateDb();
        Assert.Equal(0, readDb.Jobs.Single().RoundedCornerMask);
    }

    [Theory]
    [InlineData("Rectangle", 16)]
    [InlineData("L", 8)]
    [InlineData("U", 16)]
    [InlineData("U", 32)]
    [InlineData("Rectangle", -1)]
    public void Inside_or_nonexistent_corners_fail_validation(string shape, int mask)
    {
        var job = new Job { CustomerName = "Test", Shape = shape, RoundedCornerMask = mask, LengthInches = 120, DepthInches = 24, LeftReturnInches = shape == "Rectangle" ? null : 84, RightReturnInches = shape == "U" ? 84 : null };
        var errors = new List<System.ComponentModel.DataAnnotations.ValidationResult>();
        Assert.False(System.ComponentModel.DataAnnotations.Validator.TryValidateObject(job, new(job), errors, true));
    }

    [Theory]
    [InlineData("Rectangle", "Drop-in")]
    [InlineData("L", "Undermount")]
    [InlineData("U", "Undermount")]
    public async Task Sink_cutout_survives_save_edit_and_removal(string shape, string type)
    {
        int id;
        using (var db = CreateDb())
        {
            var job = new Job { CustomerName = "Sink test", Material = "Granite", Shape = shape, LengthInches = 120, DepthInches = 24, LeftReturnInches = shape == "Rectangle" ? null : 84, RightReturnInches = shape == "U" ? 84 : null, SinkType = type, SinkWidthInches = 30, SinkDepthInches = 18, SinkOffsetInches = 45 };
            var errors = new List<System.ComponentModel.DataAnnotations.ValidationResult>();
            Assert.True(System.ComponentModel.DataAnnotations.Validator.TryValidateObject(job, new(job), errors, true));
            await new JobsController(db).Create(job);
            id = job.Id;
        }
        using (var db = CreateDb())
        {
            var job = db.Jobs.Single();
            Assert.Equal(type, job.SinkType);
            Assert.Equal(30d, job.SinkWidthInches);
            Assert.Equal(18d, job.SinkDepthInches);
            Assert.Equal(45d, job.SinkOffsetInches);
            await new JobsController(db).Update(id, new Job { CustomerName = job.CustomerName, Material = job.Material, Shape = job.Shape, LengthInches = job.LengthInches, DepthInches = job.DepthInches, LeftReturnInches = job.LeftReturnInches, RightReturnInches = job.RightReturnInches, SinkType = "Drop-in", SinkWidthInches = 28.5, SinkDepthInches = 17, SinkOffsetInches = 10 });
        }
        using (var db = CreateDb())
        {
            var job = db.Jobs.Single();
            Assert.Equal("Drop-in", job.SinkType);
            Assert.Equal(28.5, job.SinkWidthInches);
            Assert.Equal(10d, job.SinkOffsetInches);
            await new JobsController(db).Update(id, new Job { CustomerName = job.CustomerName, Material = job.Material, Shape = job.Shape, LengthInches = job.LengthInches, DepthInches = job.DepthInches, LeftReturnInches = job.LeftReturnInches, RightReturnInches = job.RightReturnInches });
        }
        using var readDb = CreateDb();
        var cleared = readDb.Jobs.Single();
        Assert.Equal("None", cleared.SinkType);
        Assert.Null(cleared.SinkWidthInches);
        Assert.Null(cleared.SinkDepthInches);
        Assert.Null(cleared.SinkOffsetInches);
    }

    [Theory]
    [InlineData("Undermount", null, 18d, 45d)]
    [InlineData("Undermount", 30d, 0d, 45d)]
    [InlineData("Undermount", 30d, 18d, 0d)]
    [InlineData("Undermount", 30d, 18d, 91d)]
    [InlineData("Drop-in", 30d, 23d, 45d)]
    [InlineData("None", 30d, 18d, 45d)]
    [InlineData("Unknown", null, null, null)]
    public void Invalid_sink_cutouts_fail_validation(string type, double? width, double? depth, double? offset)
    {
        var job = new Job { CustomerName = "Test", LengthInches = 120, DepthInches = 24, SinkType = type, SinkWidthInches = width, SinkDepthInches = depth, SinkOffsetInches = offset };
        var errors = new List<System.ComponentModel.DataAnnotations.ValidationResult>();
        Assert.False(System.ComponentModel.DataAnnotations.Validator.TryValidateObject(job, new(job), errors, true));
    }

    [Fact]
    public async Task Customer_context_survives_create_update_and_reopen()
    {
        int id;
        using (var db = CreateDb())
        {
            var job = new Job { CustomerName = "Context test", Material = "Granite", ProjectLocation = "Anna Nagar, Chennai", InstallationArea = "Kitchen", JobNotes = "Sink near the window", LengthInches = 120, DepthInches = 24 };
            await new JobsController(db).Create(job);
            id = job.Id;
        }
        using (var db = CreateDb())
        {
            var saved = db.Jobs.Single();
            Assert.Equal("Anna Nagar, Chennai", saved.ProjectLocation);
            Assert.Equal("Kitchen", saved.InstallationArea);
            Assert.Equal("Sink near the window", saved.JobNotes);
            await new JobsController(db).Update(id, new Job { CustomerName = saved.CustomerName, Material = saved.Material, ProjectLocation = "Adyar", InstallationArea = "Bathroom", JobNotes = "Vanity", LengthInches = 48, DepthInches = 24 });
        }
        using var readDb = CreateDb();
        var updated = readDb.Jobs.Single();
        Assert.Equal("Adyar", updated.ProjectLocation);
        Assert.Equal("Bathroom", updated.InstallationArea);
        Assert.Equal("Vanity", updated.JobNotes);
    }

    [Fact]
    public void Customer_context_rejects_overlong_fields_and_unknown_installation_areas()
    {
        foreach (var job in new[] {
            new Job { CustomerName = "Test", ProjectLocation = new string('x', 201) },
            new Job { CustomerName = "Test", JobNotes = new string('x', 1001) },
            new Job { CustomerName = "Test", InstallationArea = "Unknown" },
        })
        {
            var errors = new List<System.ComponentModel.DataAnnotations.ValidationResult>();
            Assert.False(System.ComponentModel.DataAnnotations.Validator.TryValidateObject(job, new(job), errors, true));
        }
    }

    [Fact]
    public async Task Material_catalogue_drives_create_and_update_validation()
    {
        using var db = CreateDb();
        Assert.Equal(new[] { "Granite", "Quartz", "Marble" }, (await new MaterialsController(db).GetAll()).Select(m => m.Name));
        Assert.IsType<BadRequestObjectResult>((await new JobsController(db).Create(new Job { CustomerName = "Invalid", Material = "string" })).Result);
        Assert.Empty(db.Jobs);
        db.Materials.Add(new Material { Name = "Slate" });
        await db.SaveChangesAsync();
        var job = new Job { CustomerName = "Catalogue test", Material = "Slate", LengthInches = 120, DepthInches = 24, EstimatedPrice = 2200 };
        await new JobsController(db).Create(job);
        var created = job.CreatedDate;
        Assert.Equal(created, job.UpdatedDate);
        Assert.IsType<BadRequestObjectResult>((await new JobsController(db).Update(job.Id, new Job { CustomerName = "Overwrite", Material = "string" })).Result);
        Assert.Equal("Slate", db.Jobs.Single().Material);
        await new JobsController(db).Update(job.Id, new Job { CustomerName = job.CustomerName, Material = "Quartz", LengthInches = 60, DepthInches = 24, EstimatedPrice = 1100, UpdatedDate = new DateTime(2000, 1, 1) });
        Assert.Equal(created, job.CreatedDate);
        Assert.True(job.UpdatedDate >= created);
        Assert.Equal(1100m, job.EstimatedPrice);
    }

    [Fact]
    public async Task Migration_preserves_unlisted_legacy_material_without_silent_repair()
    {
        using var connection = new SqliteConnection("Data Source=:memory:");
        connection.Open();
        using var db = new AppDbContext(new DbContextOptionsBuilder<AppDbContext>().UseSqlite(connection).Options);
        db.GetService<IMigrator>().Migrate("20261124232709_Initial");
        db.Database.ExecuteSqlRaw("INSERT INTO Jobs (CustomerName, Material, CreatedDate) VALUES ('Legacy invalid', 'string', '2026-01-02 00:00:00')");
        db.Database.Migrate();
        var legacy = Assert.Single(await new JobsController(db).GetAll());
        Assert.Equal("string", legacy.Material);
        Assert.Null(legacy.UpdatedDate);
        Assert.Null(legacy.EstimatedPrice);
        Assert.Equal(3, db.Materials.Count());
    }
}
