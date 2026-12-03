import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { StampPickerComponent } from './stamp-picker.component';
import { StampService } from '../../core/services/stamp.service';
import { Stamp } from '../../core/models/stamp.model';

describe('StampPickerComponent', () => {
  let component: StampPickerComponent;
  let fixture: ComponentFixture<StampPickerComponent>;
  let stampService: StampService;
  let stampsSignal: ReturnType<typeof signal<Stamp[]>>;

  beforeEach(async () => {
    stampsSignal = signal<Stamp[]>([]);
    const mockStampService = {
      loadStamps: vi.fn().mockReturnValue(of([])),
      getStamps: vi.fn(() => stampsSignal()),
      getStampBlobUrl: vi.fn().mockReturnValue(of('blob:mock-url')),
    };

    await TestBed.configureTestingModule({
      imports: [StampPickerComponent],
      providers: [{ provide: StampService, useValue: mockStampService }],
    }).compileComponents();

    fixture = TestBed.createComponent(StampPickerComponent);
    component = fixture.componentInstance;
    stampService = TestBed.inject(StampService);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should load stamps on init if stamps are empty', () => {
    expect(stampService.loadStamps).toHaveBeenCalledTimes(1);
  });

  it('should not reload stamps on init if stamps are already loaded', async () => {
    vi.spyOn(stampService, 'getStamps').mockReturnValue([{ id: 'id-1', name: 'stamp1' }]);
    const loadStampsSpy = vi.spyOn(stampService, 'loadStamps');
    loadStampsSpy.mockClear();

    component.ngOnInit();
    expect(loadStampsSpy).not.toHaveBeenCalled();
  });

  it('should return stamp rows based on search input', () => {
    const mockStamps: Stamp[] = [
      { id: 'id-1', name: 'stamp1' },
      { id: 'id-2', name: 'stamp2' },
      { id: 'id-3', name: 'stamp3' },
      { id: 'id-4', name: 'stamp4' },
      { id: 'id-5', name: 'stamp5' },
      { id: 'id-6', name: 'stamp6' },
      { id: 'id-7', name: 'stamp7' },
      { id: 'id-8', name: 'stamp8' },
      { id: 'id-9', name: 'stamp9' },
      { id: 'id-10', name: 'stamp10' },
      { id: 'id-11', name: 'test1' },
      { id: 'id-12', name: 'test2' },
    ];
    stampsSignal.set(mockStamps);

    component.stampSearchQuery = 'stamp';
    expect(component.stampRows()).toEqual([mockStamps.slice(0, 8), mockStamps.slice(8, 10)]);
  });

  it('should filter stamps with empty query', () => {
    const mockStamps: Stamp[] = [{ id: 'id-1', name: 'stamp1' }];
    stampsSignal.set(mockStamps);

    component.stampSearchQuery = '';
    expect(component.stampRows()).toEqual([mockStamps]);
  });

  it('should store hovered stamp when mouse hovered', () => {
    const mockStamp: Stamp = { id: 'stamp-1', name: 'stamp1' };
    component.onStampHover(mockStamp);
    expect(component.hoveredStamp).toEqual(mockStamp);
  });

  it('should emit stampSelected when selectStamp is called', () => {
    const emitSpy = vi.spyOn(component.stampSelected, 'emit');
    const mockStamp: Stamp = { id: 'stamp-1', name: 'stamp1' };

    component.selectStamp(mockStamp);
    expect(emitSpy).toHaveBeenCalledWith(mockStamp);
  });

  it('should trackByRow return first stamp id or fallback to index string', () => {
    const row: Stamp[] = [
      { id: 'stamp-id-1', name: 'stamp1' },
      { id: 'stamp-id-2', name: 'stamp2' },
    ];
    expect(component.trackByRow(5, row)).toBe('stamp-id-1');
    expect(component.trackByRow(3, [])).toBe('3');
  });
});
