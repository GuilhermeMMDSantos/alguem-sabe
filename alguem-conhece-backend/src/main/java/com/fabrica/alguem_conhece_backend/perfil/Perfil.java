package com.fabrica.alguem_conhece_backend.perfil;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity 
@Table(name = "perfis")
@Getter
@Setter
@AllArgsConstructor
@NoArgsConstructor

public class Perfil{
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable=false, length=100)
    private String nome;

    @Column(name="imagem_key", length=512)
    private String imagemKey;

}