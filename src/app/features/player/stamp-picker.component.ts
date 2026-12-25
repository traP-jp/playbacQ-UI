import { Component, EventEmitter, OnInit, Output, computed, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ScrollingModule } from '@angular/cdk/scrolling';
import { MatIcon } from '@angular/material/icon';
import { Stamp } from '../../core/models/stamp.model';
import { StampService } from '../../core/services/stamp.service';
import { StampImageComponent } from './stamp-image.component';

@Component({
  selector: 'app-stamp-picker',
  imports: [FormsModule, ScrollingModule, MatIcon, StampImageComponent],
  standalone: true,
  templateUrl: './stamp-picker.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./stamp-picker.component.css'],
})
export class StampPickerComponent implements OnInit {
  @Output() stampSelected = new EventEmitter<Stamp>();

  private stampService = inject(StampService);

  readonly StampRowNum = 8;

  private _stampSearchQuery = signal<string>('');
  get stampSearchQuery(): string {
    return this._stampSearchQuery();
  }
  set stampSearchQuery(value: string) {
    this._stampSearchQuery.set(value);
  }

  hoveredStamp: Stamp | null = null;

  stampRows = computed(() => {
    const query = this.stampSearchQuery.trim().toLowerCase();
    const stamps = this.stampService.getStamps();
    const filtered = query ? stamps.filter((s) => s.name.toLowerCase().includes(query)) : stamps;
    const rows: Stamp[][] = [];
    for (let i = 0; i < filtered.length; i += this.StampRowNum) {
      rows.push(filtered.slice(i, i + this.StampRowNum));
    }
    return rows;
  });

  ngOnInit(): void {
    if (this.stampService.getStamps().length === 0) {
      this.stampService.loadStamps().subscribe();
    }
  }

  selectStamp(stamp: Stamp): void {
    this.stampSelected.emit(stamp);
  }

  onStampHover(stamp: Stamp | null): void {
    this.hoveredStamp = stamp;
  }

  trackByRow(index: number, row: Stamp[]): string {
    return row[0]?.id ?? index.toString();
  }
}
