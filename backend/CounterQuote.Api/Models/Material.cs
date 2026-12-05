using System.ComponentModel.DataAnnotations;

namespace CounterQuote.Api.Models;

public class Material
{
    public int Id { get; set; }
    [Required, MaxLength(100)]
    public string Name { get; set; } = "";
}
