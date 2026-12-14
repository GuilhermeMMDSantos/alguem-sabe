public record CadastroUserRequest(
    @NotBlank String numeroTelefone,
    @NotBlank String senha
    ) {}