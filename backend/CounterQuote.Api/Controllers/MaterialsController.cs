using CounterQuote.Api.Data;
using CounterQuote.Api.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CounterQuote.Api.Controllers;

[ApiController]
[Route("api/materials")]
public class MaterialsController(AppDbContext db) : ControllerBase
{
    [HttpGet]
    public Task<List<Material>> GetAll() => db.Materials.AsNoTracking().OrderBy(m => m.Id).ToListAsync();
}
