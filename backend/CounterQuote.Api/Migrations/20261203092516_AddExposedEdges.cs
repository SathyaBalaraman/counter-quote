using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace CounterQuote.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddExposedEdges : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "EdgeFinish",
                table: "Jobs",
                type: "TEXT",
                nullable: false,
                defaultValue: "Eased");

            migrationBuilder.AddColumn<int>(
                name: "ExposedEdgeMask",
                table: "Jobs",
                type: "INTEGER",
                nullable: false,
                defaultValue: 0);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "EdgeFinish",
                table: "Jobs");

            migrationBuilder.DropColumn(
                name: "ExposedEdgeMask",
                table: "Jobs");
        }
    }
}
