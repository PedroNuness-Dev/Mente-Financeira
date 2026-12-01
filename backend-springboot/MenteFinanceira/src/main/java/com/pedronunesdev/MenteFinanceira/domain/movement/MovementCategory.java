package com.pedronunesdev.MenteFinanceira.domain.movement;

import com.pedronunesdev.MenteFinanceira.enums.movement.MovementType;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "tb_movement_category")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class MovementCategory {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "movement_category_id")
    private Long movementCategoryId;

    @Column(name = "name", nullable = false, unique = true)
    private String name;

    @Enumerated(EnumType.STRING)
    @Column(name = "movement_type")
    private MovementType movementType;
}
